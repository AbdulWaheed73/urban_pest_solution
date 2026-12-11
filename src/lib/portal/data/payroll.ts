import { and, desc, eq, sql } from "drizzle-orm";
import { audit } from "../audit";
import { monthBounds } from "../attendance-grid";
import { todayPk } from "../dates";
import { getDb, type Db } from "../db";
import { buildEmployeesWhere } from "../employees-query";
import { HttpError } from "../http";
import { computePayroll, type DayStatus, type PayrollInput, type PayrollResult } from "../money";
import {
  aggregateTotals,
  buildFormulas,
  checkAction,
  matchesFilter,
  monthState,
  sortRows,
  type PayrollAction,
} from "../payroll-rules";
import { attendanceDays, employees, payrollAdjustments, payrollPeriods } from "../schema/employees";
import type {
  AdjustmentInput,
  AdjustmentView,
  MarkPaidInput,
  PayrollDetail,
  PayrollEmployee,
  PayrollFilter,
  PayrollHistoryResult,
  PayrollListResult,
  PayrollRow,
  PayrollSortKey,
  PeriodView,
} from "../schemas/payroll";
import { getMonthGrid } from "./attendance";

type Actor = { id: string };
type PeriodRecord = typeof payrollPeriods.$inferSelect;
type EmployeeRecord = typeof employees.$inferSelect;
type DayRow = { date: string; status: DayStatus };

function toView(p: PeriodRecord): PeriodView {
  return {
    id: p.id,
    employeeId: p.employeeId,
    year: p.year,
    month: p.month,
    baseSalary: p.baseSalary,
    calendarDays: p.calendarDays,
    employedDays: p.employedDays,
    workingDays: p.workingDays,
    presentDays: p.presentDays,
    absentDays: p.absentDays,
    leaveDays: p.leaveDays,
    dailyRate: p.dailyRate,
    deduction: p.deduction,
    adjustmentsTotal: p.adjustmentsTotal,
    netPay: p.netPay,
    status: p.status,
    stale: p.stale,
    finalizedAt: p.finalizedAt,
    paidAt: p.paidAt,
    note: p.note,
    updatedAt: p.updatedAt,
  };
}

function toEmployeeView(e: EmployeeRecord): PayrollEmployee {
  return {
    id: e.id,
    fullName: e.fullName,
    designation: e.designation,
    photoKey: e.photoKey,
    updatedAt: e.updatedAt,
    status: e.status,
    joinedOn: e.joinedOn,
    endedOn: e.endedOn,
  };
}

/** Stored columns derived from a `computePayroll` result (+ the salary it was computed with). */
function computedColumns(baseSalary: number, r: PayrollResult) {
  return {
    baseSalary,
    calendarDays: r.calendarDays,
    employedDays: r.employedDays,
    workingDays: r.workingDays,
    presentDays: r.presentDays,
    absentDays: r.absentDays,
    leaveDays: r.leaveDays,
    dailyRate: r.dailyRate,
    deduction: r.deduction,
    adjustmentsTotal: r.adjustmentsTotal,
    netPay: r.netPay,
  };
}

type Computed = ReturnType<typeof computedColumns>;

function sameNumbers(p: PeriodRecord, c: Computed): boolean {
  return (Object.keys(c) as (keyof Computed)[]).every((k) => p[k] === c[k]);
}

function inputFor(
  emp: Pick<EmployeeRecord, "baseSalary" | "joinedOn" | "endedOn">,
  year: number,
  month: number,
  days: DayRow[],
  adjustments: Array<{ amount: number }>,
): PayrollInput {
  return {
    baseSalary: emp.baseSalary,
    year,
    month,
    joinedOn: emp.joinedOn,
    endedOn: emp.endedOn,
    days,
    adjustments,
  };
}

/** Month must not be in the future (400). */
export function assertNotFuture(year: number, month: number): void {
  if (monthState(year, month, todayPk()) === "future") {
    throw new HttpError(400, "future_month", "Payroll cannot be opened for a future month");
  }
}

async function loadEmployee(db: Db, employeeId: string): Promise<EmployeeRecord | null> {
  const [row] = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
  return row ?? null;
}

async function loadPeriodRecord(db: Db, periodId: string): Promise<PeriodRecord | null> {
  const [row] = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, periodId)).limit(1);
  return row ?? null;
}

async function loadPeriodByKey(db: Db, employeeId: string, year: number, month: number): Promise<PeriodRecord | null> {
  const [row] = await db
    .select()
    .from(payrollPeriods)
    .where(
      and(eq(payrollPeriods.employeeId, employeeId), eq(payrollPeriods.year, year), eq(payrollPeriods.month, month)),
    )
    .limit(1);
  return row ?? null;
}

/**
 * Loads the employee, the month's attendance rows and (when a period exists) its adjustments, and returns
 * the exact `computePayroll` input plus the day list.
 */
export async function buildPeriodInput(db: Db, employeeId: string, year: number, month: number) {
  const emp = await loadEmployee(db, employeeId);
  if (!emp) return null;
  const { from, to } = monthBounds(year, month);
  const [attendance, existing] = await Promise.all([
    db
      .select({ date: attendanceDays.date, status: attendanceDays.status })
      .from(attendanceDays)
      .where(and(eq(attendanceDays.employeeId, employeeId), sql`${attendanceDays.date} between ${from} and ${to}`)),
    loadPeriodByKey(db, employeeId, year, month),
  ]);
  const adjustments = existing
    ? await db
        .select({ amount: payrollAdjustments.amount })
        .from(payrollAdjustments)
        .where(eq(payrollAdjustments.periodId, existing.id))
    : [];
  const days: DayRow[] = attendance;
  return { employee: emp, input: inputFor(emp, year, month, days, adjustments), days };
}

/** Writes new numbers onto a draft period (only if they changed, and only while it is still a draft). */
async function applyDraft(db: Db, p: PeriodRecord, c: Computed): Promise<PeriodRecord> {
  if (p.status !== "draft" || sameNumbers(p, c)) return p;
  const now = Date.now();
  await db
    .update(payrollPeriods)
    .set({ ...c, updatedAt: now })
    .where(and(eq(payrollPeriods.id, p.id), eq(payrollPeriods.status, "draft")));
  return { ...p, ...c, updatedAt: now };
}

/** Draft periods are recomputed from current attendance on every read; finalized and paid never are. */
export async function refreshDraft(db: Db, p: PeriodRecord): Promise<PeriodRecord> {
  if (p.status !== "draft") return p;
  const built = await buildPeriodInput(db, p.employeeId, p.year, p.month);
  if (!built) return p;
  return applyDraft(db, p, computedColumns(built.employee.baseSalary, computePayroll(built.input)));
}

async function insertPeriod(db: Db, employeeId: string, year: number, month: number, c: Computed): Promise<PeriodRecord | null> {
  const now = Date.now();
  await db
    .insert(payrollPeriods)
    .values({ id: crypto.randomUUID(), employeeId, year, month, ...c, status: "draft", stale: false, createdAt: now, updatedAt: now })
    .onConflictDoNothing({ target: [payrollPeriods.employeeId, payrollPeriods.year, payrollPeriods.month] });
  // Re-read: either our row, or the one a concurrent request inserted (unique index guards the race).
  return loadPeriodByKey(db, employeeId, year, month);
}

/** Existing period (draft refreshed), or a freshly inserted draft. Null when the employee does not exist. */
export async function getOrCreatePeriod(
  db: Db,
  employeeId: string,
  year: number,
  month: number,
): Promise<PeriodRecord | null> {
  const existing = await loadPeriodByKey(db, employeeId, year, month);
  if (existing) return refreshDraft(db, existing);
  const built = await buildPeriodInput(db, employeeId, year, month);
  if (!built) return null;
  const created = await insertPeriod(db, employeeId, year, month, computedColumns(built.employee.baseSalary, computePayroll(built.input)));
  return created ? refreshDraft(db, created) : null;
}

export async function listPayroll(
  db: Db,
  params: { year: number; month: number; page: number; pageSize: number; q: string; status: PayrollFilter; sort?: { key: PayrollSortKey; dir: "asc" | "desc" } },
): Promise<PayrollListResult> {
  const { year, month, page, pageSize } = params;
  assertNotFuture(year, month);
  const { from, to } = monthBounds(year, month);
  const where = and(
    buildEmployeesWhere({ q: params.q, status: "all" }),
    sql`${employees.joinedOn} <= ${to}`,
    sql`(${employees.endedOn} is null or ${employees.endedOn} >= ${from})`,
  );
  // Month-scoped queries (no `IN (ids...)`) keep us under D1's bound-parameter limit.
  const [people, attendance, periods, adjustments] = await Promise.all([
    db.select().from(employees).where(where),
    db
      .select({ employeeId: attendanceDays.employeeId, date: attendanceDays.date, status: attendanceDays.status })
      .from(attendanceDays)
      .where(sql`${attendanceDays.date} between ${from} and ${to}`),
    db.select().from(payrollPeriods).where(and(eq(payrollPeriods.year, year), eq(payrollPeriods.month, month))),
    db
      .select({ periodId: payrollAdjustments.periodId, amount: payrollAdjustments.amount })
      .from(payrollAdjustments)
      .where(
        sql`${payrollAdjustments.periodId} in (select "id" from "payroll_periods" where "year" = ${year} and "month" = ${month})`,
      ),
  ]);
  const daysByEmp = new Map<string, DayRow[]>();
  for (const a of attendance) {
    const list = daysByEmp.get(a.employeeId) ?? [];
    list.push({ date: a.date, status: a.status });
    daysByEmp.set(a.employeeId, list);
  }
  const adjByPeriod = new Map<string, Array<{ amount: number }>>();
  for (const a of adjustments) {
    const list = adjByPeriod.get(a.periodId) ?? [];
    list.push({ amount: a.amount });
    adjByPeriod.set(a.periodId, list);
  }
  const periodByEmp = new Map(periods.map((p) => [p.employeeId, p]));

  const rows: PayrollRow[] = [];
  for (const emp of people) {
    let period = periodByEmp.get(emp.id);
    const days = daysByEmp.get(emp.id) ?? [];
    if (!period) {
      const c = computedColumns(emp.baseSalary, computePayroll(inputFor(emp, year, month, days, [])));
      const created = await insertPeriod(db, emp.id, year, month, c);
      if (!created) continue;
      period = created;
    }
    if (period.status === "draft") {
      const c = computedColumns(emp.baseSalary, computePayroll(inputFor(emp, year, month, days, adjByPeriod.get(period.id) ?? [])));
      period = await applyDraft(db, period, c);
    }
    rows.push({ ...toView(period), employee: toEmployeeView(emp) });
  }

  const filtered = rows.filter((r) => matchesFilter(r, params.status));
  const sorted = sortRows(filtered, params.sort?.key ?? "name", params.sort?.dir ?? "asc");
  return {
    items: sorted.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    total: sorted.length,
    totals: aggregateTotals(filtered),
    year,
    month,
  };
}

/** Refreshes every draft of the month (the "Recompute" action). Returns how many rows were looked at. */
export async function recomputeMonthDrafts(db: Db, year: number, month: number): Promise<{ employees: number; drafts: number }> {
  const res = await listPayroll(db, { year, month, page: 1, pageSize: 1, q: "", status: "all" });
  return { employees: res.totals.employees, drafts: res.totals.draft };
}

async function loadAdjustments(db: Db, periodId: string): Promise<AdjustmentView[]> {
  return db
    .select({
      id: payrollAdjustments.id,
      periodId: payrollAdjustments.periodId,
      label: payrollAdjustments.label,
      amount: payrollAdjustments.amount,
      createdAt: payrollAdjustments.createdAt,
    })
    .from(payrollAdjustments)
    .where(eq(payrollAdjustments.periodId, periodId))
    .orderBy(payrollAdjustments.createdAt, payrollAdjustments.id);
}

export async function getPeriodDetail(db: Db, periodId: string): Promise<PayrollDetail | null> {
  const found = await loadPeriodRecord(db, periodId);
  if (!found) return null;
  const emp = await loadEmployee(db, found.employeeId);
  if (!emp) return null;
  const period = await refreshDraft(db, found);
  const [grid, adjustments] = await Promise.all([
    getMonthGrid(db, emp.id, period.year, period.month),
    loadAdjustments(db, period.id),
  ]);
  const view = toView(period);
  return {
    period: view,
    employee: toEmployeeView(emp),
    days: grid?.days ?? [],
    adjustments,
    formulas: buildFormulas(view),
    monthOver: monthState(period.year, period.month, todayPk()) === "past",
  };
}

function snapshot(p: PeriodView) {
  return {
    status: p.status,
    stale: p.stale,
    absentDays: p.absentDays,
    deduction: p.deduction,
    adjustmentsTotal: p.adjustmentsTotal,
    netPay: p.netPay,
  };
}

async function requirePeriod(db: Db, periodId: string): Promise<PeriodRecord> {
  const p = await loadPeriodRecord(db, periodId);
  if (!p) throw new HttpError(404, "not_found", "Payroll period not found");
  return p;
}

function guard(p: PeriodRecord, action: PayrollAction): void {
  const check = checkAction(p.status, action, monthState(p.year, p.month, todayPk()));
  if (!check.ok) throw new HttpError(check.status, check.code, check.message);
}

export async function addAdjustment(
  db: Db,
  input: AdjustmentInput & { periodId: string; actorUserId: string },
): Promise<{ adjustment: AdjustmentView; period: PeriodView }> {
  const p = await requirePeriod(db, input.periodId);
  guard(p, "adjust");
  const adjustment: AdjustmentView = {
    id: crypto.randomUUID(),
    periodId: p.id,
    label: input.label,
    amount: input.amount,
    createdAt: Date.now(),
  };
  await db.insert(payrollAdjustments).values({ ...adjustment, createdByUserId: input.actorUserId });
  const after = await refreshDraft(db, p);
  await audit(db, {
    actorUserId: input.actorUserId,
    action: "payroll.adjustment_add",
    entityType: "payroll_period",
    entityId: p.id,
    diff: { before: snapshot(toView(p)), after: snapshot(toView(after)), adjustment: { id: adjustment.id, label: adjustment.label, amount: adjustment.amount } },
  });
  return { adjustment, period: toView(after) };
}

export async function deleteAdjustment(
  db: Db,
  input: { periodId: string; adjustmentId: string; actorUserId: string },
): Promise<PeriodView> {
  const p = await requirePeriod(db, input.periodId);
  guard(p, "adjust");
  const [adj] = await db
    .select()
    .from(payrollAdjustments)
    .where(and(eq(payrollAdjustments.id, input.adjustmentId), eq(payrollAdjustments.periodId, p.id)))
    .limit(1);
  if (!adj) throw new HttpError(404, "not_found", "Adjustment not found");
  await db.delete(payrollAdjustments).where(eq(payrollAdjustments.id, adj.id));
  const after = await refreshDraft(db, p);
  await audit(db, {
    actorUserId: input.actorUserId,
    action: "payroll.adjustment_delete",
    entityType: "payroll_period",
    entityId: p.id,
    diff: { before: snapshot(toView(p)), after: snapshot(toView(after)), adjustment: { id: adj.id, label: adj.label, amount: adj.amount } },
  });
  return toView(after);
}

/** Moves a period between statuses with an optimistic `where status = from` so concurrent clicks cannot double-apply. */
async function transition(
  db: Db,
  periodId: string,
  from: PeriodRecord["status"],
  set: Partial<typeof payrollPeriods.$inferInsert>,
): Promise<void> {
  const res = await db
    .update(payrollPeriods)
    .set({ ...set, updatedAt: Date.now() })
    .where(and(eq(payrollPeriods.id, periodId), eq(payrollPeriods.status, from)))
    .returning({ id: payrollPeriods.id });
  if (res.length === 0) throw new HttpError(409, "invalid_transition", "The period changed. Reload and try again.");
}

/** draft -> finalized: freezes the numbers as computed right now. */
export async function finalizePeriod(db: Db, periodId: string, actor: Actor): Promise<PeriodView> {
  const p = await requirePeriod(db, periodId);
  guard(p, "finalize");
  const fresh = await refreshDraft(db, p);
  await transition(db, p.id, "draft", { status: "finalized", finalizedAt: Date.now(), stale: false });
  const after = (await requirePeriod(db, p.id));
  await audit(db, {
    actorUserId: actor.id,
    action: "payroll.finalize",
    entityType: "payroll_period",
    entityId: p.id,
    diff: { before: snapshot(toView(p)), after: snapshot(toView(after)), frozen: snapshot(toView(fresh)) },
  });
  return toView(after);
}

/** finalized -> draft (409 if paid). Recomputes immediately so the new numbers are visible. */
export async function reopenPeriod(db: Db, periodId: string, actor: Actor): Promise<PeriodView> {
  const p = await requirePeriod(db, periodId);
  guard(p, "reopen");
  await transition(db, p.id, "finalized", { status: "draft", finalizedAt: null, stale: false });
  const reopened = await requirePeriod(db, p.id);
  const after = await refreshDraft(db, reopened);
  await audit(db, {
    actorUserId: actor.id,
    action: "payroll.reopen",
    entityType: "payroll_period",
    entityId: p.id,
    diff: { before: snapshot(toView(p)), after: snapshot(toView(after)) },
  });
  return toView(after);
}

/** finalized -> paid (409 from draft). */
export async function markPaid(db: Db, periodId: string, input: MarkPaidInput, actor: Actor): Promise<PeriodView> {
  const p = await requirePeriod(db, periodId);
  guard(p, "pay");
  await transition(db, p.id, "finalized", { status: "paid", paidAt: Date.now(), note: input.note ?? p.note });
  const after = await requirePeriod(db, p.id);
  await audit(db, {
    actorUserId: actor.id,
    action: "payroll.paid",
    entityType: "payroll_period",
    entityId: p.id,
    diff: { before: snapshot(toView(p)), after: snapshot(toView(after)), note: input.note ?? null },
  });
  return toView(after);
}

/** Periods for one employee, newest month first. Drafts are refreshed; no periods are created. */
export async function getEmployeePayrollHistory(
  db: Db = getDb(),
  employeeId: string,
  params: { page: number; pageSize: number },
): Promise<PayrollHistoryResult> {
  const today = todayPk();
  if (params.page === 1) {
    // Make sure the current month is listed for an employee who is employed in it.
    const emp = await loadEmployee(db, employeeId);
    const { from, to } = monthBounds(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
    if (emp && emp.joinedOn <= to && (!emp.endedOn || emp.endedOn >= from)) {
      await getOrCreatePeriod(db, employeeId, Number(today.slice(0, 4)), Number(today.slice(5, 7)));
    }
  }
  const where = eq(payrollPeriods.employeeId, employeeId);
  const [rows, count] = await Promise.all([
    db
      .select()
      .from(payrollPeriods)
      .where(where)
      .orderBy(desc(payrollPeriods.year), desc(payrollPeriods.month))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(payrollPeriods).where(where),
  ]);
  const items: PeriodView[] = [];
  for (const r of rows) items.push(toView(await refreshDraft(db, r)));
  return { items, page: params.page, pageSize: params.pageSize, total: count[0]?.n ?? 0 };
}
