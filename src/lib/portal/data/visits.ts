import { and, asc, desc, eq, inArray, isNull, lte, gte, or, sql } from "drizzle-orm";
import { getBindings, type Db } from "../db";
import { HttpError } from "../http";
import { clients, sites } from "../schema/clients";
import { assignments } from "../schema/employees";
import { checkEvents, photos, visits, type Verification } from "../schema/visits";
import { durationMinutes } from "../checkin";

export interface ActiveAssignment {
  assignmentId: string;
  employeeId: string;
  siteId: string;
  siteName: string;
  siteLat: number;
  siteLng: number;
  radiusM: number;
  qrSecret: string;
  qrVersion: number;
}

/** Assignment belonging to the employee that is active on `todayPk` at an active site, or null. */
export async function findActiveAssignmentForEmployee(
  db: Db,
  assignmentId: string,
  employeeId: string,
  todayPk: string,
): Promise<ActiveAssignment | null> {
  const rows = await db
    .select({
      assignmentId: assignments.id,
      employeeId: assignments.employeeId,
      siteId: sites.id,
      siteName: sites.name,
      siteLat: sites.lat,
      siteLng: sites.lng,
      radiusM: sites.radiusM,
      qrSecret: sites.qrSecret,
      qrVersion: sites.qrVersion,
    })
    .from(assignments)
    .innerJoin(sites, eq(sites.id, assignments.siteId))
    .where(
      and(
        eq(assignments.id, assignmentId),
        eq(assignments.employeeId, employeeId),
        eq(assignments.isActive, true),
        eq(sites.isActive, true),
        lte(assignments.startDate, todayPk),
        or(isNull(assignments.endDate), gte(assignments.endDate, todayPk)),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function findOpenVisit(db: Db, assignmentId: string) {
  const rows = await db
    .select()
    .from(visits)
    .where(and(eq(visits.assignmentId, assignmentId), eq(visits.status, "open")))
    .limit(1);
  return rows[0] ?? null;
}

export interface OpenVisitTarget {
  visit: typeof visits.$inferSelect;
  assignmentId: string;
  siteId: string;
  siteName: string;
  siteLat: number;
  siteLng: number;
  radiusM: number;
  qrSecret: string;
  qrVersion: number;
}

/**
 * Open visit plus its site for a check-out. Deliberately has no date / is_active predicates: an
 * overnight shift, an ended assignment or a site deactivated mid-shift must still be closable.
 * Returns null unless the visit belongs to the employee.
 */
export async function findOpenVisitForCheckOut(
  db: Db,
  assignmentId: string,
  employeeId: string,
): Promise<OpenVisitTarget | null> {
  const rows = await db
    .select({ visit: visits, site: sites })
    .from(visits)
    .innerJoin(sites, eq(sites.id, visits.siteId))
    .where(and(eq(visits.assignmentId, assignmentId), eq(visits.status, "open"), eq(visits.employeeId, employeeId)))
    .limit(1);
  const r = rows[0];
  if (!r) return null;
  return {
    visit: r.visit,
    assignmentId,
    siteId: r.site.id,
    siteName: r.site.name,
    siteLat: r.site.lat,
    siteLng: r.site.lng,
    radiusM: r.site.radiusM,
    qrSecret: r.site.qrSecret,
    qrVersion: r.site.qrVersion,
  };
}

/** Coordinates of this employee's earlier check events at the site, for the repeat-fix rule. */
export async function previousPointsAtSite(
  db: Db,
  employeeId: string,
  siteId: string,
  limit = 20,
): Promise<Array<{ lat: number; lng: number }>> {
  const rows = await db
    .select({ lat: checkEvents.lat, lng: checkEvents.lng })
    .from(checkEvents)
    .where(and(eq(checkEvents.employeeId, employeeId), eq(checkEvents.siteId, siteId)))
    .orderBy(desc(checkEvents.serverTime))
    .limit(limit);
  return rows.flatMap((r) => (r.lat !== null && r.lng !== null ? [{ lat: r.lat, lng: r.lng }] : []));
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export interface PhotoInsert {
  id: string;
  employeeId: string;
  takenAt: number;
  r2Key: string;
  sha256: string;
  width: number;
  height: number;
  sizeBytes: number;
  hmac: string;
}

export interface EventInsert {
  id: string;
  employeeId: string;
  siteId: string;
  nonce: string;
  serverTime: number;
  clientTime: number | null;
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  distanceM: number | null;
  fingerprintScore: number;
  fingerprintJson: string;
  qrValid: boolean;
  qrSiteId: string | null;
  photoId: string;
  verdict: Verification;
  reasons: string[];
}

function errorText(err: unknown): string {
  const parts: string[] = [];
  let cur: unknown = err;
  for (let i = 0; i < 5 && cur; i++) {
    if (cur instanceof Error) {
      parts.push(cur.message);
      cur = (cur as Error & { cause?: unknown }).cause;
    } else {
      parts.push(String(cur));
      break;
    }
  }
  return parts.join(" | ");
}

/** Maps a D1/SQLite unique violation to the API's 409s; rethrows anything else. */
export function mapCheckInWriteError(err: unknown): never {
  const text = errorText(err);
  if (/UNIQUE constraint failed/i.test(text)) {
    if (/check_events\.nonce/i.test(text)) {
      throw new HttpError(409, "already_submitted", "This check-in was already submitted");
    }
    if (/visits\.assignment_id/i.test(text)) {
      throw new HttpError(409, "visit_already_open", "You already have an open visit for this assignment");
    }
  }
  throw err;
}

function eventValues(e: EventInsert, visitId: string, type: "in" | "out") {
  return {
    id: e.id,
    visitId,
    employeeId: e.employeeId,
    siteId: e.siteId,
    type,
    nonce: e.nonce,
    serverTime: e.serverTime,
    clientTime: e.clientTime,
    lat: e.lat,
    lng: e.lng,
    accuracyM: e.accuracyM,
    distanceM: e.distanceM,
    fingerprintScore: e.fingerprintScore,
    fingerprintJson: e.fingerprintJson,
    qrValid: e.qrValid,
    qrSiteId: e.qrSiteId,
    photoId: e.photoId,
    verdict: e.verdict,
    reasonsJson: JSON.stringify(e.reasons),
  };
}

/**
 * Creates the photo, the visit and the check-in event atomically in one D1 batch (a single
 * transaction). The batch rolls back entirely when the unique `nonce` index (concurrent duplicate
 * submit) or the partial `visits_one_open` index (concurrent double check-in) fires, so no
 * partial rows survive. Statement order inside the batch is dictated by foreign keys
 * (photo, then visit, then event), but the nonce check is still enforced by the same transaction.
 * A rejected check-in is stored as an already-closed visit with 0 minutes, so the employee may retry.
 */
export async function createCheckInVisit(
  db: Db,
  input: { visitId: string; assignmentId: string; date: string; photo: PhotoInsert; event: EventInsert },
): Promise<void> {
  const { event, photo } = input;
  const rejected = event.verdict === "rejected";
  try {
    await db.batch([
      db.insert(photos).values(photo),
      db.insert(visits).values({
        id: input.visitId,
        assignmentId: input.assignmentId,
        employeeId: event.employeeId,
        siteId: event.siteId,
        date: input.date,
        status: rejected ? "closed" : "open",
        verification: event.verdict,
        checkInEventId: event.id,
        checkOutEventId: rejected ? event.id : null,
        durationMin: rejected ? 0 : null,
      }),
      db.insert(checkEvents).values(eventValues(event, input.visitId, "in")),
    ]);
  } catch (err) {
    mapCheckInWriteError(err);
  }
}

/**
 * Check-out in one batch. The photo and event inserts are `INSERT ... SELECT ... WHERE EXISTS
 * (open visit)`, and the closing UPDATE has the same condition and RETURNs the row, so when a
 * concurrent out (or an auto-close) already closed the visit, all three statements affect zero
 * rows: nothing is written and nothing needs undoing; the caller gets 409 `no_open_visit`.
 * The verification is folded in SQL from the live value so an admin rejection or a queue-consumer
 * flag made while the visit was open can never be upgraded by a clean check-out.
 */
export async function closeVisitWithCheckOut(
  db: Db,
  input: {
    visit: { id: string; checkInServerTime: number; checkInVerdict: Verification };
    photo: PhotoInsert;
    event: EventInsert;
    /** worst(in verdict, out verdict); the live visit value is folded in by the UPDATE. */
    verification: Verification;
  },
  d1: D1Database = getBindings().DB,
): Promise<{ durationMin: number }> {
  const { visit, event: e, photo: p } = input;
  const durationMin = durationMinutes(visit.checkInServerTime, e.serverTime);
  // Raw prepared statements: drizzle's D1 batch cannot take `INSERT ... SELECT` / `db.run`, but
  // the D1 binding's batch is the same single transaction.
  const openCond = "WHERE EXISTS (SELECT 1 FROM visits WHERE id = ? AND status = 'open')";
  let changes: number;
  try {
    const results = await d1.batch([
      d1
        .prepare(
          `INSERT INTO photos (id, employee_id, taken_at, r2_key, sha256, width, height, size_bytes, hmac)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? ${openCond}`,
        )
        .bind(p.id, p.employeeId, p.takenAt, p.r2Key, p.sha256, p.width, p.height, p.sizeBytes, p.hmac, visit.id),
      d1
        .prepare(
          `INSERT INTO check_events (id, visit_id, employee_id, site_id, type, nonce, server_time, client_time, lat, lng,
             accuracy_m, distance_m, fingerprint_score, fingerprint_json, qr_valid, qr_site_id, photo_id, verdict, reasons_json)
           SELECT ?, ?, ?, ?, 'out', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? ${openCond}`,
        )
        .bind(
          e.id, visit.id, e.employeeId, e.siteId, e.nonce, e.serverTime, e.clientTime, e.lat, e.lng,
          e.accuracyM, e.distanceM, e.fingerprintScore, e.fingerprintJson, e.qrValid ? 1 : 0, e.qrSiteId,
          e.photoId, e.verdict, JSON.stringify(e.reasons), visit.id,
        ),
      d1
        .prepare(
          `UPDATE visits SET status = 'closed', check_out_event_id = ?, duration_min = ?,
             verification = CASE
               WHEN verification = 'rejected' OR ? = 'rejected' THEN 'rejected'
               WHEN verification = 'flagged' OR ? = 'flagged' THEN 'flagged'
               ELSE 'verified' END
           WHERE id = ? AND status = 'open'`,
        )
        .bind(e.id, durationMin, input.verification, input.verification, visit.id),
    ]);
    changes = results[2].meta.changes;
  } catch (err) {
    mapCheckInWriteError(err);
  }
  if (changes === 0) throw new HttpError(409, "no_open_visit", "This visit is already closed");
  return { durationMin };
}

export async function getCheckEvent(db: Db, id: string) {
  const rows = await db.select().from(checkEvents).where(eq(checkEvents.id, id)).limit(1);
  return rows[0] ?? null;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export interface HistoryRow {
  id: string;
  date: string;
  status: string;
  verification: Verification;
  siteName: string;
  clientName: string;
  checkInAt: number | null;
  checkOutAt: number | null;
  durationMin: number | null;
  inPhotoId: string | null;
  outPhotoId: string | null;
}

export async function listEmployeeHistory(
  db: Db,
  employeeId: string,
  { page, pageSize, dir = "desc" }: { page: number; pageSize: number; dir?: "asc" | "desc" },
): Promise<{ items: HistoryRow[]; total: number }> {
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(visits)
    .where(eq(visits.employeeId, employeeId));

  const rows = await db
    .select({
      id: visits.id,
      date: visits.date,
      status: visits.status,
      verification: visits.verification,
      siteName: sites.name,
      clientName: clients.name,
      durationMin: visits.durationMin,
      checkInEventId: visits.checkInEventId,
      checkOutEventId: visits.checkOutEventId,
      createdAt: visits.createdAt,
    })
    .from(visits)
    .innerJoin(sites, eq(sites.id, visits.siteId))
    .innerJoin(clients, eq(clients.id, sites.clientId))
    .where(eq(visits.employeeId, employeeId))
    .orderBy(...(dir === "asc" ? [asc(visits.date), asc(visits.createdAt), asc(visits.id)] : [desc(visits.date), desc(visits.createdAt), desc(visits.id)]))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const eventIds = rows.flatMap((r) => [r.checkInEventId, r.checkOutEventId]).filter((x): x is string => !!x);
  const events = eventIds.length
    ? await db
        .select({ id: checkEvents.id, serverTime: checkEvents.serverTime, photoId: checkEvents.photoId, type: checkEvents.type })
        .from(checkEvents)
        .where(inArray(checkEvents.id, eventIds))
    : [];
  const byId = new Map(events.map((e) => [e.id, e]));
  return { items: rows.map((r) => mapHistoryRow(r, byId)), total };
}

type EventLite = { id: string; serverTime: number; photoId: string; type: "in" | "out" };

/** Pure mapping used by `listEmployeeHistory`; a rejected visit has no separate check-out. */
export function mapHistoryRow(
  r: {
    id: string;
    date: string;
    status: string;
    verification: Verification;
    siteName: string;
    clientName: string;
    durationMin: number | null;
    checkInEventId: string | null;
    checkOutEventId: string | null;
  },
  events: Map<string, EventLite>,
): HistoryRow {
  const inEv = r.checkInEventId ? events.get(r.checkInEventId) : undefined;
  const outEv =
    r.checkOutEventId && r.checkOutEventId !== r.checkInEventId ? events.get(r.checkOutEventId) : undefined;
  return {
    id: r.id,
    date: r.date,
    status: r.status,
    verification: r.verification,
    siteName: r.siteName,
    clientName: r.clientName,
    checkInAt: inEv?.serverTime ?? null,
    checkOutAt: outEv?.serverTime ?? null,
    durationMin: r.durationMin,
    inPhotoId: inEv?.photoId ?? null,
    outPhotoId: outEv?.photoId ?? null,
  };
}

export interface TodayAssignment {
  assignmentId: string;
  site: { id: string; name: string; address: string; radiusM: number };
  client: { name: string };
  openVisit: { id: string; checkInAt: number | null } | null;
  lastVisitToday: {
    id: string;
    status: string;
    verification: Verification;
    checkInAt: number | null;
    checkOutAt: number | null;
    durationMin: number | null;
  } | null;
}

export async function listTodayForEmployee(db: Db, employeeId: string, todayPk: string): Promise<TodayAssignment[]> {
  const rows = await db
    .select({
      assignmentId: assignments.id,
      siteId: sites.id,
      siteName: sites.name,
      address: sites.address,
      radiusM: sites.radiusM,
      clientName: clients.name,
    })
    .from(assignments)
    .innerJoin(sites, eq(sites.id, assignments.siteId))
    .innerJoin(clients, eq(clients.id, sites.clientId))
    .where(
      and(
        eq(assignments.employeeId, employeeId),
        eq(assignments.isActive, true),
        eq(sites.isActive, true),
        lte(assignments.startDate, todayPk),
        or(isNull(assignments.endDate), gte(assignments.endDate, todayPk)),
      ),
    )
    .orderBy(sites.name);
  if (rows.length === 0) return [];

  const assignmentIds = rows.map((r) => r.assignmentId);
  const [vs, openVs] = await Promise.all([
    db
      .select()
      .from(visits)
      .where(and(inArray(visits.assignmentId, assignmentIds), eq(visits.date, todayPk)))
      .orderBy(desc(visits.createdAt)),
    db
      .select()
      .from(visits)
      .where(and(inArray(visits.assignmentId, assignmentIds), eq(visits.status, "open"))),
  ]);
  const eventIds = [...vs, ...openVs]
    .flatMap((v) => [v.checkInEventId, v.checkOutEventId])
    .filter((x): x is string => !!x);
  const events = eventIds.length
    ? await db
        .select({ id: checkEvents.id, serverTime: checkEvents.serverTime })
        .from(checkEvents)
        .where(inArray(checkEvents.id, eventIds))
    : [];
  const time = new Map(events.map((e) => [e.id, e.serverTime]));

  return rows.map((r) => {
    const open = openVs.find((v) => v.assignmentId === r.assignmentId);
    const last = vs.find((v) => v.assignmentId === r.assignmentId);
    return {
      assignmentId: r.assignmentId,
      site: { id: r.siteId, name: r.siteName, address: r.address, radiusM: r.radiusM },
      client: { name: r.clientName },
      openVisit: open
        ? { id: open.id, checkInAt: open.checkInEventId ? (time.get(open.checkInEventId) ?? null) : null }
        : null,
      lastVisitToday: last
        ? {
            id: last.id,
            status: last.status,
            verification: last.verification,
            checkInAt: last.checkInEventId ? (time.get(last.checkInEventId) ?? null) : null,
            checkOutAt:
              last.checkOutEventId && last.checkOutEventId !== last.checkInEventId
                ? (time.get(last.checkOutEventId) ?? null)
                : null,
            durationMin: last.durationMin,
          }
        : null,
    };
  });
}

export async function getPhotoForAccess(db: Db, photoId: string) {
  const rows = await db
    .select({
      id: photos.id,
      employeeId: photos.employeeId,
      r2Key: photos.r2Key,
      thumbKey: photos.thumbKey,
      siteId: checkEvents.siteId,
      clientId: sites.clientId,
    })
    .from(photos)
    .leftJoin(checkEvents, eq(checkEvents.photoId, photos.id))
    .leftJoin(sites, eq(sites.id, checkEvents.siteId))
    .where(eq(photos.id, photoId))
    .limit(1);
  return rows[0] ?? null;
}
