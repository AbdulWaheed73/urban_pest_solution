import { describe, expect, it } from "vitest";
import { eachDateInMonth, isSunday } from "../dates";
import { computePayroll, formatPKR, type DayStatus } from "../money";

function fullDays(year: number, month: number, status: (d: string) => DayStatus) {
  return eachDateInMonth(year, month).map((date) => ({ date, status: status(date) }));
}

describe("formatPKR", () => {
  it("groups without decimals", () => {
    expect(formatPKR(30000)).toBe("PKR 30,000");
    expect(formatPKR(1234567.6)).toBe("PKR 1,234,568");
    expect(formatPKR(0)).toBe("PKR 0");
  });
});

describe("computePayroll", () => {
  const base = 30000;
  it("full month, all present or off", () => {
    const days = fullDays(2026, 11, (d) => (isSunday(d) ? "off" : "present"));
    const r = computePayroll({ baseSalary: base, year: 2026, month: 11, joinedOn: "2020-01-01", days, adjustments: [] });
    expect(r.calendarDays).toBe(30);
    expect(r.employedDays).toBe(30);
    expect(r.workingDays).toBe(25);
    expect(r.absentDays).toBe(0);
    expect(r.netPay).toBe(30000);
    expect(r.dailyRate).toBe(1000);
  });
  it("leap Feb 2024 and Feb 2025", () => {
    const a = computePayroll({ baseSalary: 29000, year: 2024, month: 2, joinedOn: "2020-01-01", days: [], adjustments: [] });
    expect(a.calendarDays).toBe(29);
    expect(a.employedDays).toBe(29);
    expect(a.netPay).toBe(29000);
    const b = computePayroll({ baseSalary: 28000, year: 2025, month: 2, joinedOn: "2020-01-01", days: [], adjustments: [] });
    expect(b.calendarDays).toBe(28);
    expect(b.netPay).toBe(28000);
  });
  it("mid-month join", () => {
    const days = fullDays(2026, 11, (d) => (isSunday(d) ? "off" : "present"));
    const r = computePayroll({ baseSalary: base, year: 2026, month: 11, joinedOn: "2026-11-16", days, adjustments: [] });
    expect(r.employedDays).toBe(15);
    expect(r.netPay).toBe(Math.round((base * 15) / 30));
  });
  it("ignores days before join", () => {
    const days = fullDays(2026, 11, () => "absent");
    const r = computePayroll({ baseSalary: base, year: 2026, month: 11, joinedOn: "2026-11-16", days, adjustments: [] });
    expect(r.absentDays).toBeLessThanOrEqual(r.employedDays);
    expect(r.absentDays).toBe(13); // 15 days minus Sundays 22 and 29
  });
  it("mid-month end", () => {
    const days = fullDays(2026, 11, (d) => (isSunday(d) ? "off" : "present"));
    const r = computePayroll({ baseSalary: base, year: 2026, month: 11, joinedOn: "2020-01-01", endedOn: "2026-11-10", days, adjustments: [] });
    expect(r.employedDays).toBe(10);
    expect(r.netPay).toBe(10000);
  });
  it("all absent never below 0 or deduction over base", () => {
    const days = fullDays(2026, 11, () => "absent");
    const r = computePayroll({ baseSalary: base, year: 2026, month: 11, joinedOn: "2020-01-01", days, adjustments: [{ amount: -5000 }] });
    expect(r.netPay).toBeGreaterThanOrEqual(0);
    expect(r.deduction).toBeLessThanOrEqual(base);
    expect(r.absentDays).toBe(25); // five Sundays excluded
  });
  it("Sunday never absent even if passed as absent", () => {
    const r = computePayroll({ baseSalary: base, year: 2026, month: 11, joinedOn: "2020-01-01", days: [{ date: "2026-11-29", status: "absent" }], adjustments: [] });
    expect(r.absentDays).toBe(0);
    expect(r.netPay).toBe(base);
  });
  it("absences and adjustments", () => {
    const r = computePayroll({
      baseSalary: base, year: 2026, month: 11, joinedOn: "2020-01-01",
      days: [{ date: "2026-11-02", status: "absent" }, { date: "2026-11-03", status: "absent" }, { date: "2026-11-04", status: "leave" }],
      adjustments: [{ amount: 1500 }, { amount: -500 }],
    });
    expect(r.absentDays).toBe(2);
    expect(r.leaveDays).toBe(1);
    expect(r.deduction).toBe(2000);
    expect(r.adjustmentsTotal).toBe(1000);
    expect(r.netPay).toBe(28000 + 1000);
  });
  it("holidays reduce working days only", () => {
    const r = computePayroll({ baseSalary: base, year: 2026, month: 11, joinedOn: "2020-01-01", days: [{ date: "2026-11-09", status: "holiday" }], adjustments: [] });
    expect(r.workingDays).toBe(24);
    expect(r.netPay).toBe(base);
  });
});
