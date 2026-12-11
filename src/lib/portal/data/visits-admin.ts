import { and, desc, eq, inArray, like, sql } from "drizzle-orm";
import { audit } from "../audit";
import { reDeriveAttendanceForDay } from "../attendance-hook";
import type { Db } from "../db";
import { HttpError } from "../http";
import { auditLog, users } from "../schema/auth";
import { clients, sites } from "../schema/clients";
import { assignments, employees } from "../schema/employees";
import { checkEvents, photos, visitConfirmations, visits, type Verification } from "../schema/visits";
import {
  buildVisitsOrder,
  buildVisitsWhere,
  type VerificationFilter,
  type VisitStatusFilter,
} from "../visits-query";
import { parseReasons, unionReasons } from "../visit-labels";

export type ConfirmationState = "none" | "confirmed" | "disputed";

export interface VisitAdminRow {
  id: string;
  date: string;
  status: "open" | "closed" | "auto_closed";
  verification: Verification;
  employee: { id: string; fullName: string; photoKey: string | null; updatedAt: number };
  client: { id: string; name: string };
  site: { id: string; name: string };
  checkInAt: number | null;
  checkOutAt: number | null;
  durationMin: number | null;
  inVerdict: Verification | null;
  outVerdict: Verification | null;
  inPhotoId: string | null;
  outPhotoId: string | null;
  reasons: string[];
  confirmation: ConfirmationState;
  reviewedAt: number | null;
}

export interface ListVisitsParams {
  page: number;
  pageSize: number;
  q: string;
  sort: { key: string; dir: "asc" | "desc" };
  employeeId?: string;
  clientId?: string;
  siteId?: string;
  verification: VerificationFilter;
  status: VisitStatusFilter;
  from: string;
  to: string;
}

function toConfirmation(action: string | null): ConfirmationState {
  return action === "confirm" ? "confirmed" : action === "dispute" ? "disputed" : "none";
}

// Hand-qualified: correlated subquery inside a joined select.
const LATEST_CONFIRMATION = sql<string | null>`(select "vc"."action" from "visit_confirmations" "vc" where "vc"."visit_id" = "visits"."id" order by "vc"."created_at" desc, "vc"."id" desc limit 1)`;

export async function listVisitsAdmin(
  db: Db,
  params: ListVisitsParams,
): Promise<{ items: VisitAdminRow[]; total: number }> {
  const where = buildVisitsWhere(params);
  const base = () =>
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(visits)
      .innerJoin(employees, eq(employees.id, visits.employeeId))
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .innerJoin(clients, eq(clients.id, sites.clientId))
      .where(where);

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
        reviewedAt: visits.reviewedAt,
        employeeId: employees.id,
        employeeName: employees.fullName,
        employeePhotoKey: employees.photoKey,
        employeeUpdatedAt: employees.updatedAt,
        clientId: clients.id,
        clientName: clients.name,
        siteId: sites.id,
        siteName: sites.name,
        confirmation: LATEST_CONFIRMATION,
      })
      .from(visits)
      .innerJoin(employees, eq(employees.id, visits.employeeId))
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .innerJoin(clients, eq(clients.id, sites.clientId))
      .where(where)
      .orderBy(buildVisitsOrder(params.sort))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    base(),
  ]);

  const eventIds = rows.flatMap((r) => [r.checkInEventId, r.checkOutEventId]).filter((x): x is string => !!x);
  const events = eventIds.length
    ? await db
        .select({
          id: checkEvents.id,
          serverTime: checkEvents.serverTime,
          photoId: checkEvents.photoId,
          verdict: checkEvents.verdict,
          reasonsJson: checkEvents.reasonsJson,
        })
        .from(checkEvents)
        .where(inArray(checkEvents.id, eventIds))
    : [];
  const byId = new Map(events.map((e) => [e.id, e]));

  const items = rows.map((r): VisitAdminRow => {
    const inEv = r.checkInEventId ? byId.get(r.checkInEventId) : undefined;
    const sameEvent = r.checkOutEventId === r.checkInEventId;
    const outEv = r.checkOutEventId && !sameEvent ? byId.get(r.checkOutEventId) : undefined;
    return {
      id: r.id,
      date: r.date,
      status: r.status,
      verification: r.verification,
      employee: { id: r.employeeId, fullName: r.employeeName, photoKey: r.employeePhotoKey, updatedAt: r.employeeUpdatedAt },
      client: { id: r.clientId, name: r.clientName },
      site: { id: r.siteId, name: r.siteName },
      checkInAt: inEv?.serverTime ?? null,
      checkOutAt: outEv?.serverTime ?? null,
      durationMin: r.durationMin,
      inVerdict: inEv?.verdict ?? null,
      outVerdict: outEv?.verdict ?? null,
      inPhotoId: inEv?.photoId ?? null,
      outPhotoId: outEv?.photoId ?? null,
      reasons: unionReasons(parseReasons(inEv?.reasonsJson), parseReasons(outEv?.reasonsJson)),
      confirmation: toConfirmation(r.confirmation),
      reviewedAt: r.reviewedAt,
    };
  });
  return { items, total: totalRows[0]?.n ?? 0 };
}

export interface VisitsSummary {
  total: number;
  flagged: number;
  rejected: number;
  awaitingReview: number;
  disputed: number;
}

export async function visitsSummary(db: Db, range: { from: string; to: string }): Promise<VisitsSummary> {
  const where = buildVisitsWhere({ from: range.from, to: range.to });
  const rows = await db
    .select({
      total: sql<number>`count(*)`.mapWith(Number),
      flagged: sql<number>`coalesce(sum(case when "visits"."verification" = 'flagged' then 1 else 0 end), 0)`.mapWith(Number),
      rejected: sql<number>`coalesce(sum(case when "visits"."verification" = 'rejected' then 1 else 0 end), 0)`.mapWith(Number),
      awaitingReview:
        sql<number>`coalesce(sum(case when "visits"."verification" = 'flagged' and "visits"."reviewed_at" is null then 1 else 0 end), 0)`.mapWith(Number),
      disputed: sql<number>`coalesce(sum(case when ${LATEST_CONFIRMATION} = 'dispute' then 1 else 0 end), 0)`.mapWith(Number),
    })
    .from(visits)
    .where(where);
  return rows[0] ?? { total: 0, flagged: 0, rejected: 0, awaitingReview: 0, disputed: 0 };
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

function parseJsonObject(json: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(json);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export interface VisitPhotoDetail {
  id: string;
  width: number;
  height: number;
  sizeBytes: number;
  takenAt: number;
  processedAt: number | null;
  processError: string | null;
  hasPhash: boolean;
}

export interface VisitEventDetail {
  id: string;
  type: "in" | "out";
  serverTime: number;
  clientTime: number | null;
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  distanceM: number | null;
  fingerprintScore: number;
  fingerprintJson: Record<string, unknown>;
  qrValid: boolean;
  qrSiteId: string | null;
  verdict: Verification;
  reasons: string[];
  photo: VisitPhotoDetail | null;
}

export interface VisitConfirmationDetail {
  id: string;
  action: "confirm" | "dispute";
  note: string | null;
  createdAt: number;
  byUserId: string;
  byEmail: string | null;
}

export interface VisitAuditEntry {
  id: string;
  action: string;
  actorUserId: string | null;
  actorEmail: string | null;
  diff: unknown;
  createdAt: number;
}

export interface VisitAdminDetail {
  visit: {
    id: string;
    date: string;
    status: "open" | "closed" | "auto_closed";
    verification: Verification;
    durationMin: number | null;
    reviewNote: string | null;
    reviewedByUserId: string | null;
    reviewedByEmail: string | null;
    reviewedAt: number | null;
    createdAt: number;
    checkInEventId: string | null;
    checkOutEventId: string | null;
  };
  /** True when check-in and check-out are the same event (a rejected arrival). */
  singleEvent: boolean;
  checkIn: VisitEventDetail | null;
  checkOut: VisitEventDetail | null;
  site: { id: string; name: string; address: string; lat: number; lng: number; radiusM: number; qrVersion: number };
  client: { id: string; name: string };
  employee: { id: string; fullName: string; photoKey: string | null; updatedAt: number };
  assignment: { id: string; startDate: string; endDate: string | null };
  confirmation: ConfirmationState;
  confirmations: VisitConfirmationDetail[];
  audit: VisitAuditEntry[];
}

async function loadEvent(db: Db, id: string | null): Promise<VisitEventDetail | null> {
  if (!id) return null;
  const rows = await db.select().from(checkEvents).where(eq(checkEvents.id, id)).limit(1);
  const e = rows[0];
  if (!e) return null;
  const photoRows = await db.select().from(photos).where(eq(photos.id, e.photoId)).limit(1);
  const p = photoRows[0];
  return {
    id: e.id,
    type: e.type,
    serverTime: e.serverTime,
    clientTime: e.clientTime,
    lat: e.lat,
    lng: e.lng,
    accuracyM: e.accuracyM,
    distanceM: e.distanceM,
    fingerprintScore: e.fingerprintScore,
    fingerprintJson: parseJsonObject(e.fingerprintJson),
    qrValid: e.qrValid,
    qrSiteId: e.qrSiteId,
    verdict: e.verdict,
    reasons: parseReasons(e.reasonsJson),
    photo: p
      ? {
          id: p.id,
          width: p.width,
          height: p.height,
          sizeBytes: p.sizeBytes,
          takenAt: p.takenAt,
          processedAt: p.processedAt,
          processError: p.processError,
          hasPhash: !!p.phash,
        }
      : null,
  };
}

export async function getVisitAdmin(db: Db, visitId: string): Promise<VisitAdminDetail | null> {
  const rows = await db
    .select({
      visit: visits,
      site: sites,
      clientId: clients.id,
      clientName: clients.name,
      employee: employees,
      assignment: assignments,
    })
    .from(visits)
    .innerJoin(sites, eq(sites.id, visits.siteId))
    .innerJoin(clients, eq(clients.id, sites.clientId))
    .innerJoin(employees, eq(employees.id, visits.employeeId))
    .innerJoin(assignments, eq(assignments.id, visits.assignmentId))
    .where(eq(visits.id, visitId))
    .limit(1);
  const r = rows[0];
  if (!r) return null;
  const v = r.visit;
  const singleEvent = !!v.checkInEventId && v.checkInEventId === v.checkOutEventId;

  const [checkIn, checkOut, confRows, auditRows, reviewer] = await Promise.all([
    loadEvent(db, v.checkInEventId),
    singleEvent ? Promise.resolve(null) : loadEvent(db, v.checkOutEventId),
    db
      .select({
        id: visitConfirmations.id,
        action: visitConfirmations.action,
        note: visitConfirmations.note,
        createdAt: visitConfirmations.createdAt,
        byUserId: visitConfirmations.byUserId,
        byEmail: users.email,
      })
      .from(visitConfirmations)
      .leftJoin(users, eq(users.id, visitConfirmations.byUserId))
      .where(eq(visitConfirmations.visitId, visitId))
      .orderBy(desc(visitConfirmations.createdAt), desc(visitConfirmations.id)),
    db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        actorUserId: auditLog.actorUserId,
        actorEmail: users.email,
        diffJson: auditLog.diffJson,
        createdAt: auditLog.createdAt,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.actorUserId))
      .where(and(eq(auditLog.entityType, "visit"), eq(auditLog.entityId, visitId), like(auditLog.action, "visit.%")))
      .orderBy(desc(auditLog.createdAt), desc(auditLog.id)),
    v.reviewedByUserId
      ? db.select({ email: users.email }).from(users).where(eq(users.id, v.reviewedByUserId)).limit(1)
      : Promise.resolve([]),
  ]);

  return {
    visit: {
      id: v.id,
      date: v.date,
      status: v.status,
      verification: v.verification,
      durationMin: v.durationMin,
      reviewNote: v.reviewNote,
      reviewedByUserId: v.reviewedByUserId,
      reviewedByEmail: reviewer[0]?.email ?? null,
      reviewedAt: v.reviewedAt,
      createdAt: v.createdAt,
      checkInEventId: v.checkInEventId,
      checkOutEventId: v.checkOutEventId,
    },
    singleEvent,
    checkIn,
    checkOut,
    site: {
      id: r.site.id,
      name: r.site.name,
      address: r.site.address,
      lat: r.site.lat,
      lng: r.site.lng,
      radiusM: r.site.radiusM,
      qrVersion: r.site.qrVersion,
    },
    client: { id: r.clientId, name: r.clientName },
    employee: { id: r.employee.id, fullName: r.employee.fullName, photoKey: r.employee.photoKey, updatedAt: r.employee.updatedAt },
    assignment: { id: r.assignment.id, startDate: r.assignment.startDate, endDate: r.assignment.endDate },
    confirmation: toConfirmation(confRows[0]?.action ?? null),
    confirmations: confRows,
    audit: auditRows.map((a) => ({
      id: a.id,
      action: a.action,
      actorUserId: a.actorUserId,
      actorEmail: a.actorEmail,
      diff: a.diffJson ? safeParse(a.diffJson) : null,
      createdAt: a.createdAt,
    })),
  };
}

function safeParse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

async function loadVisit(db: Db, visitId: string) {
  const rows = await db.select().from(visits).where(eq(visits.id, visitId)).limit(1);
  const v = rows[0];
  if (!v) throw new HttpError(404, "not_found", "Visit not found");
  return v;
}

export async function reviewVisit(
  db: Db,
  input: { visitId: string; action: "approve" | "reject"; note: string | null; actorUserId: string },
): Promise<{ verification: Verification; reviewedAt: number }> {
  const v = await loadVisit(db, input.visitId);
  const next: Verification = input.action === "approve" ? "verified" : "rejected";
  const note = input.note?.trim() ? input.note.trim() : null;
  if (input.action === "reject" && !note) {
    throw new HttpError(400, "validation_error", "A note is required when rejecting", { note: ["Required"] });
  }
  const reviewedAt = Date.now();
  await db
    .update(visits)
    .set({
      verification: next,
      // Approving without a new note keeps the existing one.
      reviewNote: note ?? v.reviewNote,
      reviewedByUserId: input.actorUserId,
      reviewedAt,
    })
    .where(eq(visits.id, v.id));
  await audit(db, {
    actorUserId: input.actorUserId,
    action: input.action === "approve" ? "visit.approved" : "visit.rejected",
    entityType: "visit",
    entityId: v.id,
    diff: {
      verification: { from: v.verification, to: next },
      reviewNote: { from: v.reviewNote, to: note ?? v.reviewNote },
    },
  });
  await reDeriveAttendanceForDay(db, v.employeeId, v.date);
  return { verification: next, reviewedAt };
}

/** Adds or replaces the review note; verdict and review state (awaiting-review) are untouched. */
export async function addVisitNote(
  db: Db,
  input: { visitId: string; note: string; actorUserId: string },
): Promise<void> {
  const v = await loadVisit(db, input.visitId);
  const note = input.note.trim();
  await db
    .update(visits)
    .set({ reviewNote: note })
    .where(eq(visits.id, v.id));
  await audit(db, {
    actorUserId: input.actorUserId,
    action: "visit.noted",
    entityType: "visit",
    entityId: v.id,
    diff: { reviewNote: { from: v.reviewNote, to: note } },
  });
}
