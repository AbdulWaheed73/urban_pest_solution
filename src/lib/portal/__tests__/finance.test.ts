import { describe, expect, it } from "vitest";
import { clientBalance, paidBySchedule, scheduleStatus, type ScheduleLike } from "../finance";

const today = "2026-11-28";

describe("scheduleStatus", () => {
  const s = (dueDate: string) => ({ amount: 1000, dueDate });
  it("paid when fully or over paid, even if past due", () => {
    expect(scheduleStatus(s("2026-01-01"), 1000, today)).toBe("paid");
    expect(scheduleStatus(s("2027-01-01"), 1500, today)).toBe("paid");
  });
  it("partial when some money is in and not yet due", () => {
    expect(scheduleStatus(s("2026-12-01"), 1, today)).toBe("partial");
    expect(scheduleStatus(s("2026-12-01"), 999, today)).toBe("partial");
  });
  it("overdue when past due and not paid (including part-paid)", () => {
    expect(scheduleStatus(s("2026-11-27"), 0, today)).toBe("overdue");
    expect(scheduleStatus(s("2026-11-27"), 400, today)).toBe("overdue");
  });
  it("due today is not overdue", () => {
    expect(scheduleStatus(s(today), 0, today)).toBe("scheduled");
  });
  it("scheduled when future and unpaid", () => {
    expect(scheduleStatus(s("2026-12-28"), 0, today)).toBe("scheduled");
  });
});

describe("clientBalance", () => {
  it("is all zero for a new client", () => {
    expect(clientBalance({ schedules: [], payments: [] })).toEqual({
      totalDue: 0,
      totalPaid: 0,
      outstanding: 0,
      overdueAmount: 0,
      overdueCount: 0,
      nextDue: null,
    });
  });

  const schedules: ScheduleLike[] = [
    { id: "a", amount: 1000, dueDate: "2026-11-27", status: "overdue" },
    { id: "b", amount: 2000, dueDate: "2026-12-28", status: "scheduled" },
    { id: "c", amount: 500, dueDate: "2026-10-01", status: "paid" },
    { id: "d", amount: 800, dueDate: "2027-01-15", status: "partial" },
  ];

  it("sums due and paid, counts unlinked payments, computes overdue and next due", () => {
    const payments = [
      { amount: 500, scheduleId: "c" },
      { amount: 300, scheduleId: "a" },
      { amount: 200, scheduleId: "d" },
      { amount: 100, scheduleId: null },
    ];
    expect(clientBalance({ schedules, payments })).toEqual({
      totalDue: 4300,
      totalPaid: 1100,
      outstanding: 3200,
      overdueAmount: 700,
      overdueCount: 1,
      nextDue: { date: "2026-12-28", amount: 2000 },
    });
  });

  it("outstanding never goes negative", () => {
    const r = clientBalance({
      schedules: [{ id: "x", amount: 100, dueDate: "2026-01-01", status: "paid" }],
      payments: [{ amount: 250, scheduleId: null }],
    });
    expect(r.outstanding).toBe(0);
    expect(r.totalPaid).toBe(250);
  });

  it("next due reports the remaining amount of a part-paid schedule", () => {
    const r = clientBalance({
      schedules: [{ id: "d", amount: 800, dueDate: "2027-01-15", status: "partial" }],
      payments: [{ amount: 200, scheduleId: "d" }],
    });
    expect(r.nextDue).toEqual({ date: "2027-01-15", amount: 600 });
  });
});

describe("paidBySchedule", () => {
  it("groups linked payments and skips unlinked", () => {
    const m = paidBySchedule([
      { amount: 5, scheduleId: "a" },
      { amount: 7, scheduleId: "a" },
      { amount: 9, scheduleId: null },
    ]);
    expect(m.get("a")).toBe(12);
    expect(m.size).toBe(1);
  });
});
