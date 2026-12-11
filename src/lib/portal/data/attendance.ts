import { and, asc, between, eq, inArray, ne, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { audit } from "../audit";
import {
  attendanceCode,
  buildMonthDays,
  computeTotals,
  monthBounds,
  pickBestVisits,
  planDerivation,
  type DerivationPlan,
  type PlanRow,
  type RowLike,
} from "../attendance-grid";
import { getDb, type Db } from "../db";
import { compareIsoDates, eachDateInMonth, todayPk } from "../dates";
import { buildEmployeesWhere } from "../employees-query";
import type { DayStatus } from "../money";
import { attendanceDays, employees, holidays, payrollPeriods } from "../schema/employees";
import { visits } from "../schema/visits";
import type {
  DayView,
  HolidayRow,
  MatrixResult,
  MatrixStatus,
  MonthGrid,
} from "../schemas/attendance";

type Actor = { id: string };
type EmployeeWindow = { id: string; joinedOn: string; endedOn: string | null };
export interface DeriveCounts {
  inserted: number;
  updated: number;
  unchanged: number;
}

const BATCH_CHUNK = 40;

async function runBatch(db: Db, stmts: BatchItem<"sqlite">[]): Promise<void> {
  for (let i = 0; i < stmts.length; i += BATCH_CHUNK) {
    const chunk = stmts.slice(i, i + BATCH_CHUNK);
    if (chunk.length === 0) continue;
    await db.batch(chunk as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
  }
}

function addCounts(a: DeriveCounts, b: DeriveCounts): DeriveCounts {
  return { inserted: a.inserted + b.inserted, updated: a.updated + b.updated, unchanged: a.unchanged + b.unchanged };
}

const ZERO: DeriveCounts = { inserted: 0, updated: 0, unchanged: 0 };

/** Writes a plan. Upserts never overwrite a manual row (enforced in SQL, not just in the plan). */
async function applyPlan(db: Db, employeeId: string, plan: DerivationPlan): Promise<void> {
  const now = Date.now();
  const stmts: BatchItem<"sqlite">[] = [];
  for (const u of plan.upserts) {
    stmts.push(
      db
        .insert(attendanceDays)
        .values({
          id: crypto.randomUUID(),
          employeeId,
          date: u.date,
          status: u.status,
          source: "auto",
          visitId: u.visitId,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [attendanceDays.employeeId, attendanceDays.date],
          set: { status: u.status, source: "auto", visitId: u.visitId, note: null, markedByUserId: null, updatedAt: now },
          setWhere: sql`${attendanceDays.source} <> 'manual'`,
        }),
    );
  }
  if (plan.deleteIds.length) {
    stmts.push(
      db
        .delete(attendanceDays)
        .where(and(inArray(attendanceDays.id, plan.deleteIds), ne(attendanceDays.source, "manual"))),
    );
  }
  await runBatch(db, stmts);
}

/**
 * Flags finalized payroll periods covering `date` as stale (SPEC 5.5) and audits each one.
 * Draft and paid periods are untouched; B7 owns everything else about payroll.
 */
export async function markPayrollStale(
  db: Db,
  employeeId: string,
  date: string,
  actorUserId: string | null = null,
): Promise<number> {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const rows = await db
    .select({ id: payrollPeriods.id })
    .from(payrollPeriods)
    .where(
      and(
        eq(payrollPeriods.employeeId, employeeId),
        eq(payrollPeriods.year, year),
        eq(payrollPeriods.month, month),
        eq(payrollPeriods.status, "finalized"),
        eq(payrollPeriods.stale, false),
      ),
    );
  for (const r of rows) {
    await db
      .update(payrollPeriods)
      .set({ stale: true, updatedAt: Date.now() })
      .where(eq(payrollPeriods.id, r.id));
    await audit(db, {
      actorUserId,
      action: "payroll.stale",
      entityType: "payroll_period",
      entityId: r.id,
      diff: { employeeId, date, reason: "attendance changed in finalized period" },
    });
  }
  return rows.length;
}

async function markStaleForDates(db: Db, employeeId: string, dates: string[], actorUserId: string | null) {
  const months = new Set(dates.map((d) => d.slice(0, 7)));
  for (const m of months) await markPayrollStale(db, employeeId, `${m}-01`, actorUserId);
}

async function loadEmployeeWindow(db: Db, employeeId: string): Promise<EmployeeWindow | null> {
  const rows = await db
    .select({ id: employees.id, joinedOn: employees.joinedOn, endedOn: employees.endedOn })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  return rows[0] ?? null;
}

function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = [Number(from.slice(0, 4)), Number(from.slice(5, 7))];
  const [ty, tm] = [Number(to.slice(0, 4)), Number(to.slice(5, 7))];
  while (y < ty || (y === ty && m <= tm)) {
    for (const d of eachDateInMonth(y, m)) {
      if (compareIsoDates(d, from) >= 0 && compareIsoDates(d, to) <= 0) out.push(d);
    }
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

async function loadHolidaySet(db: Db, from: string, to: string): Promise<Set<string>> {
  const rows = await db.select({ date: holidays.date }).from(holidays).where(between(holidays.date, from, to));
  return new Set(rows.map((r) => r.date));
}

export interface DeriveOptions {
  /** Derive `absent` for today too (the 23:30 PKT cron). Default false: today is still in progress. */
  settleToday?: boolean;
  actorUserId?: string | null;
}

/** Derives (and persists) attendance for one employee over an inclusive date range. */
export async function deriveForEmployeeRange(
  db: Db,
  employeeId: string,
  fromDate: string,
  toDate: string,
  opts: DeriveOptions = {},
): Promise<DeriveCounts> {
  const emp = await loadEmployeeWindow(db, employeeId);
  if (!emp) return { ...ZERO };
  const today = todayPk();
  // Clamp to the employment window and to today; nothing to do when the range is empty.
  const from = compareIsoDates(fromDate, emp.joinedOn) < 0 ? emp.joinedOn : fromDate;
  let to = compareIsoDates(toDate, today) > 0 ? today : toDate;
  if (emp.endedOn && compareIsoDates(to, emp.endedOn) > 0) to = emp.endedOn;
  if (compareIsoDates(from, to) > 0) return { ...ZERO };

  const [holidaySet, existingRows, visitRows] = await Promise.all([
    loadHolidaySet(db, from, to),
    db
      .select({
        id: attendanceDays.id,
        date: attendanceDays.date,
        status: attendanceDays.status,
        source: attendanceDays.source,
        visitId: attendanceDays.visitId,
      })
      .from(attendanceDays)
      .where(and(eq(attendanceDays.employeeId, employeeId), between(attendanceDays.date, from, to))),
    db
      .select({
        id: visits.id,
        date: visits.date,
        verification: visits.verification,
        createdAt: visits.createdAt,
      })
      .from(visits)
      .where(and(eq(visits.employeeId, employeeId), between(visits.date, from, to))),
  ]);

  const plan = planDerivation({
    employee: emp,
    dates: datesBetween(from, to),
    holidays: holidaySet,
    existing: new Map<string, PlanRow>(existingRows.map((r) => [r.date, r])),
    visits: pickBestVisits(visitRows),
    today,
    settleToday: opts.settleToday ?? false,
  });
  await applyPlan(db, employeeId, plan);
  if (plan.changedDates.length) {
    await markStaleForDates(db, employeeId, plan.changedDates, opts.actorUserId ?? null);
  }
  return plan.counts;
}

/** Employees whose employment window contains `date`. */
async function employeesActiveOn(db: Db, date: string): Promise<EmployeeWindow[]> {
  return db
    .select({ id: employees.id, joinedOn: employees.joinedOn, endedOn: employees.endedOn })
    .from(employees)
    .where(
      and(
        sql`${employees.joinedOn} <= ${date}`,
        sql`(${employees.endedOn} is null or ${employees.endedOn} >= ${date})`,
      ),
    )
    .orderBy(asc(employees.id));
}

/** Derives one date for every employee employed on it. */
export async function deriveForDate(db: Db, date: string, opts: DeriveOptions = {}): Promise<DeriveCounts & { employees: number }> {
  const list = await employeesActiveOn(db, date);
  let counts = { ...ZERO };
  for (const e of list) {
    counts = addCounts(counts, await deriveForEmployeeRange(db, e.id, date, date, opts));
  }
  return { ...counts, employees: list.length };
}

/** Daily cron body (23:30 PKT): derive the PKT day, settling today's absences. Idempotent. */
export async function runDailyAttendance(db: Db, date: string = todayPk()) {
  return deriveForDate(db, date, { settleToday: true });
}

/** Visit review / photo processor hook. Signature is relied on by those callers. */
export async function reDeriveAttendanceForDay(db: Db, employeeId: string, date: string): Promise<void> {
  await deriveForEmployeeRange(db, employeeId, date, date);
}

/** "Recompute month": re-derives every non-manual day of the month up to today. */
export async function recomputeMonth(
  db: Db,
  employeeId: string,
  year: number,
  month: number,
  actor?: Actor,
): Promise<DeriveCounts | null> {
  const emp = await loadEmployeeWindow(db, employeeId);
  if (!emp) return null;
  const { from, to } = monthBounds(year, month);
  const counts = await deriveForEmployeeRange(db, employeeId, from, to, { actorUserId: actor?.id ?? null });
  await audit(db, {
    actorUserId: actor?.id ?? null,
    action: "attendance.recompute",
    entityType: "employee",
    entityId: employeeId,
    diff: { year, month, ...counts },
  });
  return counts;
}

async function loadHolidayNames(db: Db, from: string, to: string): Promise<Map<string, string>> {
  const rows = await db.select().from(holidays).where(between(holidays.date, from, to));
  return new Map(rows.map((r) => [r.date, r.name]));
}

export async function getMonthGrid(
  db: Db,
  employeeId: string,
  year: number,
  month: number,
): Promise<MonthGrid | null> {
  const emp = await loadEmployeeWindow(db, employeeId);
  if (!emp) return null;
  const { from, to } = monthBounds(year, month);
  const [rows, names] = await Promise.all([
    db
      .select()
      .from(attendanceDays)
      .where(and(eq(attendanceDays.employeeId, employeeId), between(attendanceDays.date, from, to))),
    loadHolidayNames(db, from, to),
  ]);
  const today = todayPk();
  const days = buildMonthDays({
    year,
    month,
    joinedOn: emp.joinedOn,
    endedOn: emp.endedOn,
    today,
    rows: new Map<string, RowLike>(rows.map((r) => [r.date, r])),
  });
  const views: DayView[] = days.map((d) => ({ ...d, holiday: names.get(d.date) ?? null }));
  return {
    employeeId,
    year,
    month,
    today,
    joinedOn: emp.joinedOn,
    endedOn: emp.endedOn,
    days: views,
    totals: computeTotals(days),
  };
}

export type SetManualResult =
  | { ok: true }
  | { ok: false; error: "not_found" | "outside_employment" | "future_date" };

export async function setManualDay(
  db: Db,
  input: { employeeId: string; date: string; status: DayStatus; note?: string; actorUserId: string },
): Promise<SetManualResult> {
  const emp = await loadEmployeeWindow(db, input.employeeId);
  if (!emp) return { ok: false, error: "not_found" };
  if (compareIsoDates(input.date, emp.joinedOn) < 0 || (emp.endedOn && compareIsoDates(input.date, emp.endedOn) > 0)) {
    return { ok: false, error: "outside_employment" };
  }
  if (compareIsoDates(input.date, todayPk()) > 0) return { ok: false, error: "future_date" };

  const [before] = await db
    .select()
    .from(attendanceDays)
    .where(and(eq(attendanceDays.employeeId, input.employeeId), eq(attendanceDays.date, input.date)))
    .limit(1);
  const now = Date.now();
  const note = input.note ?? null;
  await db
    .insert(attendanceDays)
    .values({
      id: crypto.randomUUID(),
      employeeId: input.employeeId,
      date: input.date,
      status: input.status,
      source: "manual",
      visitId: before?.visitId ?? null,
      note,
      markedByUserId: input.actorUserId,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [attendanceDays.employeeId, attendanceDays.date],
      set: { status: input.status, source: "manual", note, markedByUserId: input.actorUserId, updatedAt: now },
    });
  await audit(db, {
    actorUserId: input.actorUserId,
    action: "attendance.override",
    entityType: "attendance_day",
    entityId: `${input.employeeId}:${input.date}`,
    diff: {
      before: before ? { status: before.status, source: before.source, note: before.note } : null,
      after: { status: input.status, source: "manual", note },
    },
  });
  await markPayrollStale(db, input.employeeId, input.date, input.actorUserId);
  return { ok: true };
}

export type ClearManualResult = { ok: true } | { ok: false; error: "not_found" | "not_manual" };

/** Removes a manual override and falls back to the auto derivation for that date. */
export async function clearManualDay(
  db: Db,
  input: { employeeId: string; date: string; actorUserId: string },
): Promise<ClearManualResult> {
  const [before] = await db
    .select()
    .from(attendanceDays)
    .where(and(eq(attendanceDays.employeeId, input.employeeId), eq(attendanceDays.date, input.date)))
    .limit(1);
  if (!before) return { ok: false, error: "not_found" };
  if (before.source !== "manual") return { ok: false, error: "not_manual" };
  await db
    .delete(attendanceDays)
    .where(and(eq(attendanceDays.id, before.id), eq(attendanceDays.source, "manual")));
  await deriveForEmployeeRange(db, input.employeeId, input.date, input.date, {
    actorUserId: input.actorUserId,
  });
  const [after] = await db
    .select({ status: attendanceDays.status })
    .from(attendanceDays)
    .where(and(eq(attendanceDays.employeeId, input.employeeId), eq(attendanceDays.date, input.date)))
    .limit(1);
  await audit(db, {
    actorUserId: input.actorUserId,
    action: "attendance.override_clear",
    entityType: "attendance_day",
    entityId: `${input.employeeId}:${input.date}`,
    diff: {
      before: { status: before.status, source: before.source, note: before.note },
      after: after ? { status: after.status, source: "auto" } : null,
    },
  });
  await markPayrollStale(db, input.employeeId, input.date, input.actorUserId);
  return { ok: true };
}

export async function getAttendanceMatrix(
  db: Db,
  params: { year: number; month: number; page: number; pageSize: number; q: string; status: MatrixStatus },
): Promise<MatrixResult> {
  const { year, month, page, pageSize } = params;
  const { from, to } = monthBounds(year, month);
  const base = buildEmployeesWhere({ q: params.q, status: params.status });
  // Only employees employed at some point in the month.
  const where = and(
    base,
    sql`${employees.joinedOn} <= ${to}`,
    sql`(${employees.endedOn} is null or ${employees.endedOn} >= ${from})`,
  );
  const [people, totalRows, names] = await Promise.all([
    db
      .select({
        id: employees.id,
        fullName: employees.fullName,
        designation: employees.designation,
        photoKey: employees.photoKey,
        updatedAt: employees.updatedAt,
        status: employees.status,
        joinedOn: employees.joinedOn,
        endedOn: employees.endedOn,
      })
      .from(employees)
      .where(where)
      .orderBy(asc(employees.fullName), asc(employees.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(employees).where(where),
    loadHolidayNames(db, from, to),
  ]);
  const ids = people.map((p) => p.id);
  const rows = ids.length
    ? await db
        .select()
        .from(attendanceDays)
        .where(and(inArray(attendanceDays.employeeId, ids), between(attendanceDays.date, from, to)))
    : [];
  const byEmp = new Map<string, Map<string, RowLike>>();
  for (const r of rows) {
    const m = byEmp.get(r.employeeId) ?? new Map<string, RowLike>();
    m.set(r.date, r);
    byEmp.set(r.employeeId, m);
  }
  const today = todayPk();
  const dates = eachDateInMonth(year, month);
  const items = people.map((p) => {
    const days = buildMonthDays({
      year,
      month,
      joinedOn: p.joinedOn,
      endedOn: p.endedOn,
      today,
      rows: byEmp.get(p.id) ?? new Map(),
    });
    return {
      employee: {
        id: p.id,
        fullName: p.fullName,
        designation: p.designation,
        photoKey: p.photoKey,
        updatedAt: p.updatedAt,
        status: p.status,
      },
      cells: days.map((d) => ({
        code: attendanceCode(d.status),
        manual: d.source === "manual",
        note: d.source === "manual" ? d.note : null,
        editable: d.inEmployment && !d.future,
      })),
      totals: computeTotals(days),
    };
  });
  return {
    year,
    month,
    today,
    days: dates.map((date) => ({
      date,
      weekday: new Date(`${date}T00:00:00Z`).getUTCDay(),
      holiday: names.get(date) ?? null,
    })),
    items,
    total: totalRows[0]?.n ?? 0,
    page,
    pageSize,
  };
}

export async function listHolidays(db: Db = getDb(), year: number): Promise<HolidayRow[]> {
  return db
    .select()
    .from(holidays)
    .where(between(holidays.date, `${year}-01-01`, `${year}-12-31`))
    .orderBy(asc(holidays.date));
}

/** Insert or rename a holiday, then re-derive that date for everyone (holiday outranks visits). */
export async function upsertHoliday(db: Db, input: { date: string; name: string }, actor: Actor) {
  const [before] = await db.select().from(holidays).where(eq(holidays.date, input.date)).limit(1);
  await db
    .insert(holidays)
    .values({ date: input.date, name: input.name })
    .onConflictDoUpdate({ target: holidays.date, set: { name: input.name } });
  await audit(db, {
    actorUserId: actor.id,
    action: before ? "holiday.update" : "holiday.create",
    entityType: "holiday",
    entityId: input.date,
    diff: { before: before ?? null, after: input },
  });
  const rederived = await deriveForDate(db, input.date, { actorUserId: actor.id });
  return { holiday: input, rederived };
}

export async function deleteHoliday(db: Db, date: string, actor: Actor): Promise<boolean> {
  const [before] = await db.select().from(holidays).where(eq(holidays.date, date)).limit(1);
  if (!before) return false;
  await db.delete(holidays).where(eq(holidays.date, date));
  await audit(db, {
    actorUserId: actor.id,
    action: "holiday.delete",
    entityType: "holiday",
    entityId: date,
    diff: { before },
  });
  await deriveForDate(db, date, { actorUserId: actor.id });
  return true;
}
