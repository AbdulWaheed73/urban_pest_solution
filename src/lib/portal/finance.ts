import { compareIsoDates } from "./dates";

export type ScheduleStatus = "scheduled" | "partial" | "paid" | "overdue";

/**
 * Status of one payment schedule given the sum of payments linked to it.
 * paid >= amount -> paid; past due and not fully paid -> overdue (even when part-paid, so a
 * late instalment never hides from receivables); some money in -> partial; otherwise scheduled.
 */
export function scheduleStatus(
  schedule: { amount: number; dueDate: string },
  paidTowards: number,
  today: string,
): ScheduleStatus {
  if (paidTowards >= schedule.amount) return "paid";
  if (compareIsoDates(schedule.dueDate, today) < 0) return "overdue";
  if (paidTowards > 0) return "partial";
  return "scheduled";
}

export interface ScheduleLike {
  id: string;
  amount: number;
  dueDate: string;
  status: ScheduleStatus;
}

export interface PaymentLike {
  amount: number;
  scheduleId: string | null;
}

export interface ClientBalance {
  totalDue: number;
  totalPaid: number;
  /** Never negative: an overpayment does not become a credit here. */
  outstanding: number;
  /** Unpaid remainder of schedules whose status is overdue. */
  overdueAmount: number;
  overdueCount: number;
  /** Earliest not-yet-due unpaid schedule (remaining amount), or null. */
  nextDue: { date: string; amount: number } | null;
}

/** Sum of linked payments per schedule id. */
export function paidBySchedule(payments: PaymentLike[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const p of payments) {
    if (p.scheduleId) map.set(p.scheduleId, (map.get(p.scheduleId) ?? 0) + p.amount);
  }
  return map;
}

/** Unlinked payments count toward totalPaid; schedule.status is trusted (computed with `scheduleStatus`). */
export function clientBalance(input: { schedules: ScheduleLike[]; payments: PaymentLike[] }): ClientBalance {
  const { schedules, payments } = input;
  const paid = paidBySchedule(payments);
  const totalDue = schedules.reduce((s, x) => s + x.amount, 0);
  const totalPaid = payments.reduce((s, p) => s + p.amount, 0);

  let overdueAmount = 0;
  let overdueCount = 0;
  let nextDue: ClientBalance["nextDue"] = null;
  for (const s of schedules) {
    const remaining = Math.max(0, s.amount - (paid.get(s.id) ?? 0));
    if (s.status === "overdue") {
      overdueAmount += remaining;
      overdueCount += 1;
    } else if (s.status === "scheduled" || s.status === "partial") {
      if (!nextDue || compareIsoDates(s.dueDate, nextDue.date) < 0) {
        nextDue = { date: s.dueDate, amount: remaining };
      }
    }
  }
  return { totalDue, totalPaid, outstanding: Math.max(0, totalDue - totalPaid), overdueAmount, overdueCount, nextDue };
}
