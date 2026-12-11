import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { audit } from "../audit";
import {
  latestConfirmation,
  type ClientConfirmation,
  type ClientVisitStatus,
  type ClientVisitStatusFilter,
} from "../client-visits";
import { buildClientStatusWhere, LATEST_CONFIRMATION_SQL } from "../client-visits-query";
import type { Db } from "../db";
import { HttpError } from "../http";
import { sites } from "../schema/clients";
import { employees } from "../schema/employees";
import { checkEvents, visitConfirmations, visits, type Verification } from "../schema/visits";
import { clientVerificationLabel, type ClientVerificationLabel } from "../client-portal";

const n = sql<number>`count(*)`.mapWith(Number);

export interface ClientVisitRow {
  id: string;
  date: string;
  status: ClientVisitStatus;
  isOpen: boolean;
  site: { id: string; name: string };
  employee: { id: string; fullName: string; photoKey: string | null; designation: string | null };
  checkInAt: number | null;
  checkOutAt: number | null;
  durationMin: number | null;
  verification: Verification;
  clientLabel: ClientVerificationLabel;
  inPhotoId: string | null;
  outPhotoId: string | null;
  confirmation: ClientConfirmation;
}

export interface ClientVisitListParams {
  page: number;
  pageSize: number;
  from?: string;
  to?: string;
  siteId?: string;
  status?: ClientVisitStatusFilter;
}

export interface ClientListResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Sites of this client only; used to scope every query and to fill the site filter. */
export async function listClientSiteOptions(db: Db, clientId: string): Promise<Array<{ id: string; name: string }>> {
  return db
    .select({ id: sites.id, name: sites.name })
    .from(sites)
    .where(eq(sites.clientId, clientId))
    .orderBy(asc(sites.name), asc(sites.id));
}

function scopeWhere(clientId: string, p: { from?: string; to?: string; siteId?: string }): SQL[] {
  const parts: SQL[] = [sql`"sites"."client_id" = ${clientId}`];
  if (p.from) parts.push(sql`"visits"."date" >= ${p.from}`);
  if (p.to) parts.push(sql`"visits"."date" <= ${p.to}`);
  if (p.siteId) parts.push(sql`"visits"."site_id" = ${p.siteId}`);
  return parts;
}

interface EventInfo {
  id: string;
  serverTime: number;
  photoId: string;
}

async function loadEvents(db: Db, ids: string[]): Promise<Map<string, EventInfo>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ id: checkEvents.id, serverTime: checkEvents.serverTime, photoId: checkEvents.photoId })
    .from(checkEvents)
    .where(inArray(checkEvents.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r]));
}

/** In/out times and photos for a visit; a rejected arrival uses one event for both, so it has no "out". */
function resolveEvents(
  inId: string | null,
  outId: string | null,
  events: Map<string, EventInfo>,
): { inEv: EventInfo | null; outEv: EventInfo | null; singleEvent: boolean } {
  const inEv = inId ? (events.get(inId) ?? null) : null;
  const singleEvent = !!inId && inId === outId;
  const outEv = outId && !singleEvent ? (events.get(outId) ?? null) : null;
  return { inEv, outEv, singleEvent };
}

export async function listClientVisits(
  db: Db,
  clientId: string,
  params: ClientVisitListParams,
): Promise<ClientListResult<ClientVisitRow>> {
  const parts = scopeWhere(clientId, params);
  const statusWhere = buildClientStatusWhere(params.status ?? "all");
  if (statusWhere) parts.push(statusWhere);
  const where = and(...parts);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: visits.id,
        date: visits.date,
        status: visits.status,
        verification: visits.verification,
        durationMin: visits.durationMin,
        checkInEventId: visits.checkInEventId,
        checkOutEventId: visits.checkOutEventId,
        siteId: sites.id,
        siteName: sites.name,
        employeeId: employees.id,
        employeeName: employees.fullName,
        employeePhotoKey: employees.photoKey,
        employeeDesignation: employees.designation,
        confirmation: sql<string | null>`${LATEST_CONFIRMATION_SQL}`,
      })
      .from(visits)
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .innerJoin(employees, eq(employees.id, visits.employeeId))
      .where(where)
      .orderBy(desc(visits.date), desc(visits.createdAt), desc(visits.id))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ n }).from(visits).innerJoin(sites, eq(sites.id, visits.siteId)).where(where),
  ]);

  const events = await loadEvents(
    db,
    rows.flatMap((r) => [r.checkInEventId, r.checkOutEventId]).filter((x): x is string => !!x),
  );

  const items = rows.map((r): ClientVisitRow => {
    const { inEv, outEv } = resolveEvents(r.checkInEventId, r.checkOutEventId, events);
    return {
      id: r.id,
      date: r.date,
      status: r.status,
      isOpen: r.status === "open",
      site: { id: r.siteId, name: r.siteName },
      employee: {
        id: r.employeeId,
        fullName: r.employeeName,
        photoKey: r.employeePhotoKey,
        designation: r.employeeDesignation,
      },
      checkInAt: inEv?.serverTime ?? null,
      checkOutAt: outEv?.serverTime ?? null,
      durationMin: r.durationMin,
      verification: r.verification,
      clientLabel: clientVerificationLabel(r.verification),
      inPhotoId: inEv?.photoId ?? null,
      outPhotoId: outEv?.photoId ?? null,
      confirmation: latestConfirmation(r.confirmation ? [{ action: r.confirmation }] : []),
    };
  });
  return { items, total: totalRows[0]?.n ?? 0, page: params.page, pageSize: params.pageSize };
}

export interface ClientVisitConfirmation {
  id: string;
  action: "confirm" | "dispute";
  note: string | null;
  createdAt: number;
}

export interface ClientVisitDetail {
  id: string;
  date: string;
  status: ClientVisitStatus;
  isOpen: boolean;
  verification: Verification;
  clientLabel: ClientVerificationLabel;
  site: { id: string; name: string; address: string };
  employee: { id: string; fullName: string; photoKey: string | null; designation: string | null };
  checkInAt: number | null;
  checkOutAt: number | null;
  durationMin: number | null;
  inPhotoId: string | null;
  outPhotoId: string | null;
  /** Arrival was not accepted: check-in and check-out are the same event. */
  singleEvent: boolean;
  confirmation: ClientConfirmation;
  /** Newest first. */
  confirmations: ClientVisitConfirmation[];
}

/** Returns null when the visit does not exist or is on another client's site. */
export async function getClientVisit(db: Db, clientId: string, visitId: string): Promise<ClientVisitDetail | null> {
  const rows = await db
    .select({
      id: visits.id,
      date: visits.date,
      status: visits.status,
      verification: visits.verification,
      durationMin: visits.durationMin,
      checkInEventId: visits.checkInEventId,
      checkOutEventId: visits.checkOutEventId,
      siteId: sites.id,
      siteName: sites.name,
      siteAddress: sites.address,
      employeeId: employees.id,
      employeeName: employees.fullName,
      employeePhotoKey: employees.photoKey,
      employeeDesignation: employees.designation,
    })
    .from(visits)
    .innerJoin(sites, eq(sites.id, visits.siteId))
    .innerJoin(employees, eq(employees.id, visits.employeeId))
    .where(and(eq(visits.id, visitId), eq(sites.clientId, clientId)))
    .limit(1);
  const r = rows[0];
  if (!r) return null;

  const [events, conf] = await Promise.all([
    loadEvents(db, [r.checkInEventId, r.checkOutEventId].filter((x): x is string => !!x)),
    db
      .select({
        id: visitConfirmations.id,
        action: visitConfirmations.action,
        note: visitConfirmations.note,
        createdAt: visitConfirmations.createdAt,
      })
      .from(visitConfirmations)
      .where(eq(visitConfirmations.visitId, visitId))
      .orderBy(desc(visitConfirmations.createdAt), desc(visitConfirmations.id)),
  ]);
  const { inEv, outEv, singleEvent } = resolveEvents(r.checkInEventId, r.checkOutEventId, events);
  return {
    id: r.id,
    date: r.date,
    status: r.status,
    isOpen: r.status === "open",
    verification: r.verification,
    clientLabel: clientVerificationLabel(r.verification),
    site: { id: r.siteId, name: r.siteName, address: r.siteAddress },
    employee: {
      id: r.employeeId,
      fullName: r.employeeName,
      photoKey: r.employeePhotoKey,
      designation: r.employeeDesignation,
    },
    checkInAt: inEv?.serverTime ?? null,
    checkOutAt: outEv?.serverTime ?? null,
    durationMin: r.durationMin,
    inPhotoId: inEv?.photoId ?? null,
    outPhotoId: outEv?.photoId ?? null,
    singleEvent,
    confirmation: latestConfirmation(conf),
    confirmations: conf,
  };
}

/**
 * Records the client's answer. A new row supersedes the previous one (latest wins), so a client can
 * change their mind; the history stays for the admin.
 */
export async function confirmVisit(
  db: Db,
  input: { clientId: string; visitId: string; action: "confirm" | "dispute"; note?: string | null; byUserId: string },
): Promise<ClientVisitConfirmation> {
  const rows = await db
    .select({ id: visits.id, status: visits.status })
    .from(visits)
    .innerJoin(sites, eq(sites.id, visits.siteId))
    .where(and(eq(visits.id, input.visitId), eq(sites.clientId, input.clientId)))
    .limit(1);
  const visit = rows[0];
  if (!visit) throw new HttpError(404, "not_found", "Visit not found");
  if (visit.status === "open") {
    throw new HttpError(409, "visit_open", "The technician is still on site. You can respond once the visit ends.");
  }

  const prev = await db
    .select({ createdAt: visitConfirmations.createdAt })
    .from(visitConfirmations)
    .where(eq(visitConfirmations.visitId, input.visitId))
    .orderBy(desc(visitConfirmations.createdAt))
    .limit(1);
  // Strictly later than any earlier answer so "latest wins" never ties within one millisecond.
  const createdAt = Math.max(Date.now(), (prev[0]?.createdAt ?? 0) + 1);
  const note = input.action === "dispute" ? (input.note?.trim() || null) : null;
  const row = { id: crypto.randomUUID(), visitId: input.visitId, action: input.action, note, byUserId: input.byUserId, createdAt };
  await db.insert(visitConfirmations).values(row);

  await audit(db, {
    actorUserId: input.byUserId,
    action: input.action === "confirm" ? "visit.client_confirmed" : "visit.client_disputed",
    entityType: "visit",
    entityId: input.visitId,
    diff: { action: input.action, ...(note ? { note } : {}), superseded: prev.length > 0 },
  });
  return { id: row.id, action: row.action, note, createdAt };
}

export interface ClientPhotoRow {
  photoId: string;
  type: "in" | "out";
  takenAt: number;
  /** Visit date (Asia/Karachi calendar day); the gallery groups on this. */
  date: string;
  visitId: string;
  site: { id: string; name: string };
  employee: { id: string; fullName: string };
  verification: Verification;
}

export interface ClientPhotoListParams {
  page: number;
  pageSize: number;
  from?: string;
  to?: string;
  siteId?: string;
}

export async function listClientPhotos(
  db: Db,
  clientId: string,
  params: ClientPhotoListParams,
): Promise<ClientListResult<ClientPhotoRow>> {
  const where = and(...scopeWhere(clientId, params));
  const base = () =>
    db
      .select({
        photoId: checkEvents.photoId,
        type: checkEvents.type,
        takenAt: checkEvents.serverTime,
        date: visits.date,
        visitId: visits.id,
        siteId: sites.id,
        siteName: sites.name,
        employeeId: employees.id,
        employeeName: employees.fullName,
        verification: visits.verification,
      })
      .from(checkEvents)
      .innerJoin(visits, eq(visits.id, checkEvents.visitId))
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .innerJoin(employees, eq(employees.id, visits.employeeId))
      .where(where);

  const [rows, totalRows] = await Promise.all([
    base()
      .orderBy(desc(checkEvents.serverTime), desc(checkEvents.id))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db
      .select({ n })
      .from(checkEvents)
      .innerJoin(visits, eq(visits.id, checkEvents.visitId))
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .where(where),
  ]);
  return {
    items: rows.map((r) => ({
      photoId: r.photoId,
      type: r.type,
      takenAt: r.takenAt,
      date: r.date,
      visitId: r.visitId,
      site: { id: r.siteId, name: r.siteName },
      employee: { id: r.employeeId, fullName: r.employeeName },
      verification: r.verification,
    })),
    total: totalRows[0]?.n ?? 0,
    page: params.page,
    pageSize: params.pageSize,
  };
}
