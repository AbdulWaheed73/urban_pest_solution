import type {
  PayrollFilter,
  PayrollFormulas,
  PayrollRow,
  PayrollSortKey,
  PayrollStatus,
  PayrollTotals,
  PeriodView,
} from "./schemas/payroll";

export type MonthState = "future" | "current" | "past";

/** Where `year-month` sits relative to `today` (an Asia/Karachi ISO date). */
export function monthState(year: number, month: number, today: string): MonthState {
  const cur = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7));
  const idx = year * 12 + month;
  return idx > cur ? "future" : idx === cur ? "current" : "past";
}

export type PayrollAction = "finalize" | "reopen" | "pay" | "adjust";

export type ActionCheck =
  | { ok: true }
  | { ok: false; status: 409; code: "invalid_transition" | "period_locked" | "month_not_over"; message: string };

/**
 * Status machine: draft -> finalized -> paid; finalized -> draft (reopen); paid is terminal.
 * Adjustments only while draft. Finalizing needs the month to be over.
 */
export function checkAction(status: PayrollStatus, action: PayrollAction, state: MonthState): ActionCheck {
  switch (action) {
    case "adjust":
      return status === "draft"
        ? { ok: true }
        : { ok: false, status: 409, code: "period_locked", message: "Only a draft period can have adjustments. Reopen it first." };
    case "finalize":
      if (status !== "draft") {
        return { ok: false, status: 409, code: "invalid_transition", message: `A ${status} period cannot be finalized.` };
      }
      if (state !== "past") {
        return { ok: false, status: 409, code: "month_not_over", message: "This month has not ended yet. Finalize once it is over." };
      }
      return { ok: true };
    case "reopen":
      if (status === "paid") {
        return { ok: false, status: 409, code: "invalid_transition", message: "A paid period cannot be reopened. Add a correction as an adjustment in the next period." };
      }
      return status === "finalized"
        ? { ok: true }
        : { ok: false, status: 409, code: "invalid_transition", message: "Only a finalized period can be reopened." };
    case "pay":
      return status === "finalized"
        ? { ok: true }
        : { ok: false, status: 409, code: "invalid_transition", message: "Only a finalized period can be marked paid." };
  }
}

export function availableActions(status: PayrollStatus, state: MonthState): PayrollAction[] {
  return (["finalize", "reopen", "pay"] as const).filter((a) => checkAction(status, a, state).ok);
}

type TotalsRow = Pick<PeriodView, "baseSalary" | "deduction" | "adjustmentsTotal" | "netPay" | "status" | "stale">;

export function aggregateTotals(rows: TotalsRow[]): PayrollTotals {
  const t: PayrollTotals = {
    employees: rows.length,
    totalBase: 0,
    totalDeductions: 0,
    totalAdjustments: 0,
    totalNet: 0,
    draft: 0,
    finalized: 0,
    paid: 0,
    stale: 0,
  };
  for (const r of rows) {
    t.totalBase += r.baseSalary;
    t.totalDeductions += r.deduction;
    t.totalAdjustments += r.adjustmentsTotal;
    t.totalNet += r.netPay;
    t[r.status] += 1;
    if (r.stale) t.stale += 1;
  }
  return t;
}

export function matchesFilter(row: Pick<PeriodView, "status" | "stale">, filter: PayrollFilter): boolean {
  if (filter === "all") return true;
  if (filter === "stale") return row.stale;
  return row.status === filter;
}

export function sortRows(rows: PayrollRow[], key: PayrollSortKey, dir: "asc" | "desc"): PayrollRow[] {
  const sign = dir === "desc" ? -1 : 1;
  const val = (r: PayrollRow) =>
    key === "name" ? r.employee.fullName.toLowerCase() : key === "netPay" ? r.netPay : r.absentDays;
  return [...rows].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    const c = x < y ? -1 : x > y ? 1 : 0;
    return c !== 0 ? c * sign : a.employee.fullName.localeCompare(b.employee.fullName) || a.id.localeCompare(b.id);
  });
}

const NUM = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0, minimumFractionDigits: 0 });
const n = (v: number) => NUM.format(v);

type FormulaInput = Pick<
  PeriodView,
  "baseSalary" | "calendarDays" | "employedDays" | "absentDays" | "deduction" | "adjustmentsTotal" | "netPay" | "dailyRate"
>;

/** Literal formulas with the stored numbers substituted, so every figure on screen is explainable. */
export function buildFormulas(p: FormulaInput): PayrollFormulas {
  const paidDays = p.employedDays - p.absentDays;
  // netPay is clamped at 0; when it is not, the base part is exactly netPay - adjustments.
  const clamped = p.netPay === 0 && Math.round((p.baseSalary * paidDays) / p.calendarDays) + p.adjustmentsTotal < 0;
  const basePart = clamped ? Math.round((p.baseSalary * paidDays) / p.calendarDays) : p.netPay - p.adjustmentsTotal;
  const adjSign = p.adjustmentsTotal < 0 ? "−" : "+";
  return {
    net: `Net = round(${n(p.baseSalary)} × (${p.employedDays} − ${p.absentDays}) ÷ ${p.calendarDays}) + adjustments = ${n(basePart)} ${adjSign} ${n(Math.abs(p.adjustmentsTotal))}`,
    deduction: `Deduction = round(${n(p.baseSalary)} × ${p.absentDays} ÷ ${p.calendarDays}) = ${n(p.deduction)}`,
    dailyRate: `Daily rate (display only) = round(${n(p.baseSalary)} ÷ ${p.calendarDays}) = ${n(p.dailyRate)}`,
    note: clamped ? "The total would be negative, so net pay is held at 0." : null,
  };
}
