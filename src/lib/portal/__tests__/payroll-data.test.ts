import { describe, expect, it } from "vitest";
import { eachDateInMonth, isSunday } from "../dates";
import { computePayroll, type DayStatus } from "../money";
import {
  aggregateTotals,
  availableActions,
  buildFormulas,
  checkAction,
  matchesFilter,
  monthState,
  sortRows,
} from "../payroll-rules";
import type { PayrollRow, PayrollStatus } from "../schemas/payroll";

const TODAY = "2026-11-28";

describe("monthState", () => {
  it("classifies past, current and future months", () => {
    expect(monthState(2026, 10, TODAY)).toBe("past");
    expect(monthState(2026, 11, TODAY)).toBe("current");
    expect(monthState(2026, 12, TODAY)).toBe("future");
    expect(monthState(2027, 1, TODAY)).toBe("future");
    expect(monthState(2025, 12, "2026-01-01")).toBe("past");
  });
});

describe("status transitions", () => {
  const ok = (s: PayrollStatus, a: Parameters<typeof checkAction>[1], m: "past" | "current" = "past") =>
    checkAction(s, a, m).ok;

  it("allows draft -> finalized -> paid and finalized -> draft", () => {
    expect(ok("draft", "finalize")).toBe(true);
    expect(ok("finalized", "pay")).toBe(true);
    expect(ok("finalized", "reopen")).toBe(true);
  });

  it("rejects everything else", () => {
    expect(ok("draft", "pay")).toBe(false);
    expect(ok("draft", "reopen")).toBe(false);
    expect(ok("finalized", "finalize")).toBe(false);
    expect(ok("paid", "finalize")).toBe(false);
    expect(ok("paid", "pay")).toBe(false);
    expect(ok("paid", "reopen")).toBe(false);
  });

  it("paid is terminal: nothing is available", () => {
    expect(availableActions("paid", "past")).toEqual([]);
  });

  it("adjustments only on draft, with period_locked otherwise", () => {
    expect(ok("draft", "adjust", "current")).toBe(true);
    for (const s of ["finalized", "paid"] as const) {
      const r = checkAction(s, "adjust", "past");
      expect(r).toMatchObject({ ok: false, status: 409, code: "period_locked" });
    }
  });

  it("cannot finalize before the month has ended (month_not_over)", () => {
    expect(checkAction("draft", "finalize", "current")).toMatchObject({ ok: false, status: 409, code: "month_not_over" });
    expect(availableActions("draft", "current")).toEqual([]);
    expect(availableActions("draft", "past")).toEqual(["finalize"]);
    expect(availableActions("finalized", "past")).toEqual(["reopen", "pay"]);
  });
});

function row(over: Partial<PayrollRow> & { name: string }): PayrollRow {
  const { name, ...rest } = over;
  return {
    id: name,
    employeeId: name,
    year: 2026,
    month: 10,
    baseSalary: 30000,
    calendarDays: 31,
    employedDays: 31,
    workingDays: 26,
    presentDays: 20,
    absentDays: 0,
    leaveDays: 0,
    dailyRate: 968,
    deduction: 0,
    adjustmentsTotal: 0,
    netPay: 30000,
    status: "draft",
    stale: false,
    finalizedAt: null,
    paidAt: null,
    note: null,
    updatedAt: 0,
    employee: {
      id: name,
      fullName: name,
      designation: null,
      photoKey: null,
      updatedAt: 0,
      status: "active",
      joinedOn: "2026-01-01",
      endedOn: null,
    },
    ...rest,
  };
}

describe("totals, filters and sorting", () => {
  const rows = [
    row({ name: "Bilal", baseSalary: 45000, deduction: 2903, netPay: 42097, status: "finalized", stale: true, absentDays: 2 }),
    row({ name: "Aamir", baseSalary: 30000, deduction: 968, netPay: 14516 + 5000, adjustmentsTotal: 5000, status: "paid", absentDays: 1 }),
    row({ name: "Chand", baseSalary: 20000, netPay: 20000, status: "draft" }),
  ];

  it("aggregates", () => {
    expect(aggregateTotals(rows)).toEqual({
      employees: 3,
      totalBase: 95000,
      totalDeductions: 3871,
      totalAdjustments: 5000,
      totalNet: 42097 + 19516 + 20000,
      draft: 1,
      finalized: 1,
      paid: 1,
      stale: 1,
    });
    expect(aggregateTotals([]).employees).toBe(0);
  });

  it("filters by status and stale", () => {
    expect(rows.filter((r) => matchesFilter(r, "all"))).toHaveLength(3);
    expect(rows.filter((r) => matchesFilter(r, "paid")).map((r) => r.id)).toEqual(["Aamir"]);
    expect(rows.filter((r) => matchesFilter(r, "stale")).map((r) => r.id)).toEqual(["Bilal"]);
    expect(rows.filter((r) => matchesFilter(r, "draft")).map((r) => r.id)).toEqual(["Chand"]);
  });

  it("sorts by name, net pay and absent days in both directions", () => {
    expect(sortRows(rows, "name", "asc").map((r) => r.id)).toEqual(["Aamir", "Bilal", "Chand"]);
    expect(sortRows(rows, "netPay", "desc").map((r) => r.id)).toEqual(["Bilal", "Chand", "Aamir"]);
    expect(sortRows(rows, "absentDays", "desc").map((r) => r.id)[0]).toBe("Bilal");
  });
});

describe("buildFormulas", () => {
  it("renders the spec example literally", () => {
    const f = buildFormulas({
      baseSalary: 45000,
      calendarDays: 30,
      employedDays: 30,
      absentDays: 2,
      deduction: 3000,
      adjustmentsTotal: 0,
      netPay: 42000,
      dailyRate: 1500,
    });
    expect(f.net).toBe("Net = round(45,000 × (30 − 2) ÷ 30) + adjustments = 42,000 + 0");
    expect(f.deduction).toBe("Deduction = round(45,000 × 2 ÷ 30) = 3,000");
    expect(f.dailyRate).toBe("Daily rate (display only) = round(45,000 ÷ 30) = 1,500");
    expect(f.note).toBeNull();
  });

  it("shows signed adjustments and the clamp note", () => {
    const pos = buildFormulas({ baseSalary: 45000, calendarDays: 31, employedDays: 31, absentDays: 2, deduction: 2903, adjustmentsTotal: 5000, netPay: 47097, dailyRate: 1452 });
    expect(pos.net).toContain("= 42,097 + 5,000");
    const neg = buildFormulas({ baseSalary: 45000, calendarDays: 31, employedDays: 31, absentDays: 2, deduction: 2903, adjustmentsTotal: -2000, netPay: 40097, dailyRate: 1452 });
    expect(neg.net).toContain("= 42,097 − 2,000");
    const clamped = buildFormulas({ baseSalary: 1000, calendarDays: 30, employedDays: 30, absentDays: 0, deduction: 0, adjustmentsTotal: -5000, netPay: 0, dailyRate: 33 });
    expect(clamped.net).toContain("= 1,000 − 5,000");
    expect(clamped.note).toMatch(/held at 0/);
  });
});

/** Attendance rows -> computePayroll input -> net, the way data/payroll.ts feeds it. */
function attendanceFor(year: number, month: number, joinedOn: string, overrides: Record<string, DayStatus>) {
  return eachDateInMonth(year, month)
    .filter((d) => d >= joinedOn)
    .map((date) => ({
      date,
      status: (overrides[date] ?? (isSunday(date) ? "off" : "present")) as DayStatus,
    }));
}

describe("attendance rows -> net pay", () => {
  it("February of a leap year (29 days), full month, 2 absences", () => {
    const days = attendanceFor(2028, 2, "2027-01-01", { "2028-02-03": "absent", "2028-02-10": "absent" });
    const r = computePayroll({ baseSalary: 58000, year: 2028, month: 2, joinedOn: "2027-01-01", days, adjustments: [] });
    expect(r.calendarDays).toBe(29);
    expect(r.employedDays).toBe(29);
    expect(r.absentDays).toBe(2);
    expect(r.deduction).toBe(4000); // 58000 * 2 / 29
    expect(r.netPay).toBe(54000);
  });

  it("mid-month join in October: 30,000 joined on the 16th, 1 absence", () => {
    const days = attendanceFor(2026, 10, "2026-10-16", { "2026-10-20": "absent" });
    const r = computePayroll({ baseSalary: 30000, year: 2026, month: 10, joinedOn: "2026-10-16", days, adjustments: [] });
    expect(r.employedDays).toBe(16);
    expect(r.absentDays).toBe(1);
    expect(r.netPay).toBe(Math.round((30000 * 15) / 31)); // 14516
    expect(r.netPay).toBe(14516);
  });

  it("full month with an adjustment: 45,000, 2 absent, +5,000 bonus", () => {
    const days = attendanceFor(2026, 10, "2026-10-01", { "2026-10-05": "absent", "2026-10-06": "absent", "2026-10-07": "leave" });
    const r = computePayroll({ baseSalary: 45000, year: 2026, month: 10, joinedOn: "2026-10-01", days, adjustments: [{ amount: 5000 }] });
    expect(r.deduction).toBe(2903);
    expect(r.netPay).toBe(47097);
    expect(r.leaveDays).toBe(1);
  });
});
