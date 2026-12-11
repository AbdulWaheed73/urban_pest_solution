import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { assignmentStatus, rangesOverlap } from "../assignments";
import { buildAssignmentsOrder, buildAssignmentsWhere } from "../assignments-query";
import { audit } from "../audit";
import { addDays, todayPk } from "../dates";
import { getDb, type Db } from "../db";
import { clients, sites } from "../schema/clients";
import { assignments, employees } from "../schema/employees";
import { visits } from "../schema/visits";
import type {
  AssignmentFormValues,
  AssignmentRow,
  AssignmentStatusFilter,
  AssignmentSummary,
  AssignmentUpdateValues,
  ClientStaffGroup,
  SiteOption,
} from "../schemas/assignments";
import { escapeLike } from "../clients-query";

type Actor = { id: string };

export type AssignmentError =
  | "not_found"
  | "employee_not_found"
  | "site_not_found"
  | "employee_inactive"
  | "site_inactive"
  | "overlapping_assignment"
  | "invalid_dates"
  | "has_visits";

export type AssignmentResult = { ok: true; assignment: AssignmentRow } | { ok: false; error: AssignmentError };

const rowColumns = {
  id: assignments.id,
  employeeId: employees.id,
  employeeName: employees.fullName,
  employeePhotoKey: employees.photoKey,
  employeeDesignation: employees.designation,
  siteId: sites.id,
  siteName: sites.name,
  siteAddress: sites.address,
  clientId: clients.id,
  clientName: clients.name,
  startDate: assignments.startDate,
  endDate: assignments.endDate,
  notes: assignments.notes,
  isActive: assignments.isActive,
};

type RawRow = {
  id: string;
  employeeId: string;
  employeeName: string;
  employeePhotoKey: string | null;
  employeeDesignation: string | null;
  siteId: string;
  siteName: string;
  siteAddress: string;
  clientId: string;
  clientName: string;
  startDate: string;
  endDate: string | null;
  notes: string | null;
  isActive: boolean;
};

function toRow(r: RawRow, today: string): AssignmentRow {
  return {
    id: r.id,
    employee: {
      id: r.employeeId,
      fullName: r.employeeName,
      photoKey: r.employeePhotoKey,
      designation: r.employeeDesignation,
    },
    site: { id: r.siteId, name: r.siteName, address: r.siteAddress },
    client: { id: r.clientId, name: r.clientName },
    startDate: r.startDate,
    endDate: r.endDate,
    notes: r.notes,
    isActive: r.isActive,
    status: assignmentStatus(r, today),
  };
}

function baseSelect(db: Db) {
  return db
    .select(rowColumns)
    .from(assignments)
    .innerJoin(employees, eq(employees.id, assignments.employeeId))
    .innerJoin(sites, eq(sites.id, assignments.siteId))
    .innerJoin(clients, eq(clients.id, sites.clientId));
}

export async function listAssignments(
  params: {
    page: number;
    pageSize: number;
    q: string;
    status: AssignmentStatusFilter;
    date: string;
    clientId?: string;
    employeeId?: string;
    siteId?: string;
    sort: { key: string; dir: "asc" | "desc" };
  },
  db: Db = getDb(),
): Promise<{ items: AssignmentRow[]; total: number }> {
  const where = buildAssignmentsWhere(params);
  const [rows, totalRows] = await Promise.all([
    baseSelect(db)
      .where(where)
      .orderBy(...buildAssignmentsOrder(params.sort))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(assignments)
      .innerJoin(employees, eq(employees.id, assignments.employeeId))
      .innerJoin(sites, eq(sites.id, assignments.siteId))
      .innerJoin(clients, eq(clients.id, sites.clientId))
      .where(where),
  ]);
  return { items: rows.map((r) => toRow(r, params.date)), total: totalRows[0]?.n ?? 0 };
}

export async function getAssignmentRow(id: string, db: Db = getDb()): Promise<AssignmentRow | null> {
  const rows = await baseSelect(db).where(eq(assignments.id, id)).limit(1);
  return rows[0] ? toRow(rows[0], todayPk()) : null;
}

/** All statuses, newest first. For detail-page panels (small lists). */
export async function listAssignmentsFor(
  scope: { employeeId: string } | { siteId: string } | { clientId: string },
  db: Db = getDb(),
): Promise<AssignmentRow[]> {
  const where: SQL =
    "employeeId" in scope
      ? eq(assignments.employeeId, scope.employeeId)
      : "siteId" in scope
        ? eq(assignments.siteId, scope.siteId)
        : eq(sites.clientId, scope.clientId);
  const rows = await baseSelect(db)
    .where(where)
    .orderBy(desc(assignments.startDate), desc(assignments.createdAt), asc(assignments.id));
  const today = todayPk();
  return rows.map((r) => toRow(r, today));
}

/** Assignments the employee can check in to on `today`: active dates, active site and active employee. */
export async function listActiveAssignmentsForEmployee(
  db: Db,
  employeeId: string,
  today: string,
): Promise<AssignmentRow[]> {
  const rows = await baseSelect(db)
    .where(
      and(
        eq(assignments.employeeId, employeeId),
        eq(assignments.isActive, true),
        sql`${assignments.startDate} <= ${today}`,
        sql`(${assignments.endDate} is null or ${assignments.endDate} >= ${today})`,
        eq(sites.isActive, true),
        eq(employees.status, "active"),
      ),
    )
    .orderBy(asc(sites.name), asc(assignments.id));
  return rows.map((r) => toRow(r, today));
}

/** Staff currently on each of the client's sites (active assignment, active site, active employee). */
export async function listAssignedStaffForClient(
  db: Db,
  clientId: string,
  today: string,
): Promise<ClientStaffGroup[]> {
  const siteRows = await db
    .select({ id: sites.id, name: sites.name })
    .from(sites)
    .where(and(eq(sites.clientId, clientId), eq(sites.isActive, true)))
    .orderBy(asc(sites.name), asc(sites.id));
  const rows = await baseSelect(db)
    .where(
      and(
        eq(sites.clientId, clientId),
        eq(assignments.isActive, true),
        sql`${assignments.startDate} <= ${today}`,
        sql`(${assignments.endDate} is null or ${assignments.endDate} >= ${today})`,
        eq(sites.isActive, true),
        eq(employees.status, "active"),
      ),
    )
    .orderBy(asc(employees.fullName), asc(assignments.id));
  return siteRows.map((s) => ({
    site: s,
    staff: rows
      .filter((r) => r.siteId === s.id)
      .map((r) => ({
        employeeId: r.employeeId,
        fullName: r.employeeName,
        designation: r.employeeDesignation,
        photoKey: r.employeePhotoKey,
        since: r.startDate,
      })),
  }));
}

/**
 * May this client see the employee's photo? True when the employee has an assignment on one of the
 * client's sites that is active today or ended within the last 90 days.
 */
export async function clientMaySeeEmployee(
  db: Db,
  clientId: string,
  employeeId: string,
  today: string = todayPk(),
): Promise<boolean> {
  const cutoff = addDays(today, -90);
  const rows = await db
    .select({ id: assignments.id })
    .from(assignments)
    .innerJoin(sites, eq(sites.id, assignments.siteId))
    .where(
      and(
        eq(assignments.employeeId, employeeId),
        eq(sites.clientId, clientId),
        eq(assignments.isActive, true),
        sql`${assignments.startDate} <= ${today}`,
        sql`(${assignments.endDate} is null or ${assignments.endDate} >= ${cutoff})`,
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function getAssignmentSummary(date: string, db: Db = getDb()): Promise<AssignmentSummary> {
  const live = and(
    eq(assignments.isActive, true),
    eq(sites.isActive, true),
    eq(employees.status, "active"),
  );
  const [activeRows, upcomingRows, unassignedRows] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(assignments)
      .innerJoin(employees, eq(employees.id, assignments.employeeId))
      .innerJoin(sites, eq(sites.id, assignments.siteId))
      .where(
        and(
          live,
          sql`${assignments.startDate} <= ${date}`,
          sql`(${assignments.endDate} is null or ${assignments.endDate} >= ${date})`,
        ),
      ),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(assignments)
      .innerJoin(employees, eq(employees.id, assignments.employeeId))
      .innerJoin(sites, eq(sites.id, assignments.siteId))
      .where(and(live, sql`${assignments.startDate} > ${date}`)),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(employees)
      .where(
        and(
          eq(employees.status, "active"),
          sql`${employees.joinedOn} <= ${date}`,
          sql`not exists (select 1 from "assignments" inner join "sites" on "sites"."id" = "assignments"."site_id" where "assignments"."employee_id" = "employees"."id" and "assignments"."is_active" = 1 and "sites"."is_active" = 1 and "assignments"."start_date" <= ${date} and ("assignments"."end_date" is null or "assignments"."end_date" >= ${date}))`,
        ),
      ),
  ]);
  return {
    date,
    activeToday: activeRows[0]?.n ?? 0,
    upcoming: upcomingRows[0]?.n ?? 0,
    unassignedEmployees: unassignedRows[0]?.n ?? 0,
  };
}

/** Active sites (with client name) matching `q` on site or client name, for the assignment form picker. */
export async function listSiteOptions(
  params: { q: string; clientId?: string; siteId?: string; limit?: number },
  db: Db = getDb(),
): Promise<SiteOption[]> {
  const parts: SQL[] = [eq(sites.isActive, true)];
  const q = params.q.trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    parts.push(sql`(${sites.name} like ${pattern} escape '\\' or ${clients.name} like ${pattern} escape '\\')`);
  }
  if (params.clientId) parts.push(eq(sites.clientId, params.clientId));
  if (params.siteId) parts.push(eq(sites.id, params.siteId));
  const rows = await db
    .select({
      id: sites.id,
      name: sites.name,
      address: sites.address,
      clientId: clients.id,
      clientName: clients.name,
    })
    .from(sites)
    .innerJoin(clients, eq(clients.id, sites.clientId))
    .where(and(...parts))
    .orderBy(asc(clients.name), asc(sites.name), asc(sites.id))
    .limit(params.limit ?? 30);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    address: r.address,
    client: { id: r.clientId, name: r.clientName },
  }));
}

/** Another active assignment of the same employee+site whose dates overlap the given range. */
async function hasOverlap(
  db: Db,
  employeeId: string,
  siteId: string,
  startDate: string,
  endDate: string | null,
  excludeId?: string,
): Promise<boolean> {
  const rows = await db
    .select({ id: assignments.id, startDate: assignments.startDate, endDate: assignments.endDate })
    .from(assignments)
    .where(
      and(eq(assignments.employeeId, employeeId), eq(assignments.siteId, siteId), eq(assignments.isActive, true)),
    );
  return rows.some((r) => r.id !== excludeId && rangesOverlap(startDate, endDate, r.startDate, r.endDate));
}

export async function createAssignment(
  input: AssignmentFormValues,
  actor: Actor,
  db: Db = getDb(),
): Promise<AssignmentResult> {
  const [emp] = await db
    .select({ status: employees.status })
    .from(employees)
    .where(eq(employees.id, input.employeeId))
    .limit(1);
  if (!emp) return { ok: false, error: "employee_not_found" };
  const [site] = await db
    .select({ isActive: sites.isActive })
    .from(sites)
    .where(eq(sites.id, input.siteId))
    .limit(1);
  if (!site) return { ok: false, error: "site_not_found" };
  if (emp.status !== "active") return { ok: false, error: "employee_inactive" };
  if (!site.isActive) return { ok: false, error: "site_inactive" };

  const endDate = input.endDate ?? null;
  if (await hasOverlap(db, input.employeeId, input.siteId, input.startDate, endDate)) {
    return { ok: false, error: "overlapping_assignment" };
  }
  const id = crypto.randomUUID();
  await db.insert(assignments).values({
    id,
    employeeId: input.employeeId,
    siteId: input.siteId,
    startDate: input.startDate,
    endDate,
    notes: input.notes ?? null,
    isActive: true,
    createdByUserId: actor.id,
    createdAt: Date.now(),
  });
  await audit(db, {
    actorUserId: actor.id,
    action: "assignment.create",
    entityType: "assignment",
    entityId: id,
    diff: { employeeId: input.employeeId, siteId: input.siteId, startDate: input.startDate, endDate },
  });
  const created = await getAssignmentRow(id, db);
  if (!created) throw new Error("Assignment insert did not persist");
  return { ok: true, assignment: created };
}

export async function updateAssignment(
  id: string,
  patch: AssignmentUpdateValues,
  actor: Actor,
  db: Db = getDb(),
): Promise<AssignmentResult> {
  const current = await getAssignmentRow(id, db);
  if (!current) return { ok: false, error: "not_found" };
  const startDate = patch.startDate ?? current.startDate;
  const endDate = patch.endDate === undefined ? current.endDate : patch.endDate;
  const notes = patch.notes === undefined ? current.notes : patch.notes;
  if (endDate !== null && endDate < startDate) return { ok: false, error: "invalid_dates" };
  if (
    current.isActive &&
    (await hasOverlap(db, current.employee.id, current.site.id, startDate, endDate, id))
  ) {
    return { ok: false, error: "overlapping_assignment" };
  }
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  if (startDate !== current.startDate) changes.startDate = { from: current.startDate, to: startDate };
  if (endDate !== current.endDate) changes.endDate = { from: current.endDate, to: endDate };
  if (notes !== current.notes) changes.notes = { from: current.notes, to: notes };
  if (Object.keys(changes).length === 0) return { ok: true, assignment: current };
  await db.update(assignments).set({ startDate, endDate, notes }).where(eq(assignments.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: "assignment.update",
    entityType: "assignment",
    entityId: id,
    diff: changes,
  });
  return { ok: true, assignment: (await getAssignmentRow(id, db)) ?? current };
}

/** Sets endDate (default today). Keeps isActive; "ended" is derived. */
export async function endAssignment(
  id: string,
  endDate: string | undefined,
  actor: Actor,
  db: Db = getDb(),
): Promise<AssignmentResult> {
  const current = await getAssignmentRow(id, db);
  if (!current) return { ok: false, error: "not_found" };
  const end = endDate ?? todayPk();
  if (end < current.startDate) return { ok: false, error: "invalid_dates" };
  await db.update(assignments).set({ endDate: end }).where(eq(assignments.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: "assignment.end",
    entityType: "assignment",
    entityId: id,
    diff: { endDate: { from: current.endDate, to: end } },
  });
  return { ok: true, assignment: (await getAssignmentRow(id, db)) ?? current };
}

export async function setAssignmentActive(
  id: string,
  isActive: boolean,
  actor: Actor,
  db: Db = getDb(),
): Promise<AssignmentResult> {
  const current = await getAssignmentRow(id, db);
  if (!current) return { ok: false, error: "not_found" };
  if (current.isActive === isActive) return { ok: true, assignment: current };
  if (isActive && (await hasOverlap(db, current.employee.id, current.site.id, current.startDate, current.endDate, id))) {
    return { ok: false, error: "overlapping_assignment" };
  }
  await db.update(assignments).set({ isActive }).where(eq(assignments.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: isActive ? "assignment.enable" : "assignment.disable",
    entityType: "assignment",
    entityId: id,
    diff: { isActive: { from: current.isActive, to: isActive } },
  });
  return { ok: true, assignment: (await getAssignmentRow(id, db)) ?? current };
}

/** Deletes only when the assignment has no visits (visits cascade, so the check is explicit). */
export async function deleteAssignment(
  id: string,
  actor: Actor,
  db: Db = getDb(),
): Promise<{ ok: true } | { ok: false; error: "not_found" | "has_visits" }> {
  const current = await getAssignmentRow(id, db);
  if (!current) return { ok: false, error: "not_found" };
  const [v] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(visits)
    .where(eq(visits.assignmentId, id));
  if ((v?.n ?? 0) > 0) return { ok: false, error: "has_visits" };
  await db.delete(assignments).where(eq(assignments.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: "assignment.delete",
    entityType: "assignment",
    entityId: id,
    diff: { employeeId: current.employee.id, siteId: current.site.id, startDate: current.startDate },
  });
  return { ok: true };
}
