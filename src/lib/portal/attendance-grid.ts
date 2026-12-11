import { deriveAttendance } from "./attendance";
import { compareIsoDates, daysInMonth, eachDateInMonth, isSunday } from "./dates";
import type { DayStatus } from "./money";

export type Verification = "verified" | "flagged" | "rejected";
export type AttendanceCode = "P" | "A" | "L" | "O" | "H" | "-";

const VERIFICATION_RANK: Record<Verification, number> = { verified: 0, flagged: 1, rejected: 2 };

export interface VisitCandidate {
  id: string;
  date: string;
  verification: Verification;
  createdAt: number;
}

/**
 * One visit per date: verified beats flagged beats rejected; ties go to the earliest created
 * (then id) so the choice is stable across runs.
 */
export function pickBestVisits(rows: VisitCandidate[]): Map<string, { visitId: string; verification: Verification }> {
  const best = new Map<string, VisitCandidate>();
  for (const r of rows) {
    const cur = best.get(r.date);
    if (!cur) {
      best.set(r.date, r);
      continue;
    }
    const a = VERIFICATION_RANK[r.verification];
    const b = VERIFICATION_RANK[cur.verification];
    if (a < b || (a === b && (r.createdAt < cur.createdAt || (r.createdAt === cur.createdAt && r.id < cur.id)))) {
      best.set(r.date, r);
    }
  }
  const out = new Map<string, { visitId: string; verification: Verification }>();
  for (const [date, v] of best) out.set(date, { visitId: v.id, verification: v.verification });
  return out;
}

const CODES: Record<DayStatus, AttendanceCode> = {
  present: "P",
  absent: "A",
  leave: "L",
  off: "O",
  holiday: "H",
};

export function attendanceCode(status: DayStatus | null): AttendanceCode {
  return status ? CODES[status] : "-";
}

export interface AttendanceTotals {
  present: number;
  absent: number;
  leave: number;
  off: number;
  holiday: number;
  unmarked: number;
}

export function emptyTotals(): AttendanceTotals {
  return { present: 0, absent: 0, leave: 0, off: 0, holiday: 0, unmarked: 0 };
}

export interface GridDay {
  date: string;
  weekday: number; // 0 = Sunday .. 6 = Saturday
  status: DayStatus | null;
  source: "auto" | "manual" | null;
  visitId: string | null;
  note: string | null;
  /** date is within [joinedOn, endedOn]. */
  inEmployment: boolean;
  /** date is after today (Asia/Karachi). */
  future: boolean;
}

export interface RowLike {
  status: DayStatus;
  source: "auto" | "manual";
  visitId: string | null;
  note: string | null;
}

/**
 * Every calendar day of the month with the stored row (if any). Days outside the employment window
 * and future days never carry a status, even if a stray row exists.
 */
export function buildMonthDays(input: {
  year: number;
  month: number;
  joinedOn: string;
  endedOn: string | null;
  today: string;
  rows: Map<string, RowLike>;
}): GridDay[] {
  const { joinedOn, endedOn, today, rows } = input;
  return eachDateInMonth(input.year, input.month).map((date) => {
    const inEmployment =
      compareIsoDates(date, joinedOn) >= 0 && (!endedOn || compareIsoDates(date, endedOn) <= 0);
    const future = compareIsoDates(date, today) > 0;
    const row = inEmployment && !future ? rows.get(date) : undefined;
    const [y, m, d] = date.split("-").map(Number);
    return {
      date,
      weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay(),
      status: row?.status ?? null,
      source: row?.source ?? null,
      visitId: row?.visitId ?? null,
      note: row?.note ?? null,
      inEmployment,
      future,
    };
  });
}

/** `unmarked` counts only days that should have a row (employed, not future) but do not. */
export function computeTotals(days: GridDay[]): AttendanceTotals {
  const t = emptyTotals();
  for (const d of days) {
    if (d.status) t[d.status] += 1;
    else if (d.inEmployment && !d.future) t.unmarked += 1;
  }
  return t;
}

/** Mon-first column index (0..6) for the first day of a month, for the calendar grid offset. */
export function mondayOffset(year: number, month: number): number {
  const wd = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return (wd + 6) % 7;
}

export function monthBounds(year: number, month: number): { from: string; to: string } {
  const mm = String(month).padStart(2, "0");
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(daysInMonth(year, month)).padStart(2, "0")}` };
}

export { isSunday };

export interface PlanRow {
  id: string;
  date: string;
  status: DayStatus;
  source: "auto" | "manual";
  visitId: string | null;
}

export interface DerivationPlan {
  upserts: Array<{ date: string; status: DayStatus; visitId: string | null }>;
  deleteIds: string[];
  counts: { inserted: number; updated: number; unchanged: number };
  /** Dates whose stored row changes (insert, update or delete). */
  changedDates: string[];
}

/**
 * Turns `deriveAttendance` output into writes. Rules beyond SPEC 5.4:
 * - dates after `today` are never derived;
 * - an unsettled today (the day is not over) never gets a fresh `absent`: nothing is inserted, and an
 *   existing auto row that would flip to absent is removed instead (cron settles it at 23:30 PKT).
 */
export function planDerivation(input: {
  employee: { joinedOn: string; endedOn: string | null };
  dates: string[];
  holidays: Set<string>;
  existing: Map<string, PlanRow>;
  visits: Map<string, { visitId: string; verification: Verification }>;
  today: string;
  settleToday: boolean;
}): DerivationPlan {
  const { today, settleToday, existing } = input;
  const derived = deriveAttendance({
    employee: input.employee,
    dates: input.dates.filter((d) => compareIsoDates(d, today) <= 0),
    holidays: input.holidays,
    existing: new Map([...existing].map(([d, r]) => [d, { status: r.status, source: r.source }])),
    visits: input.visits,
  });
  const plan: DerivationPlan = { upserts: [], deleteIds: [], counts: { inserted: 0, updated: 0, unchanged: 0 }, changedDates: [] };
  for (const d of derived) {
    const ex = existing.get(d.date);
    if (d.date === today && !settleToday && d.status === "absent") {
      if (ex) {
        plan.deleteIds.push(ex.id);
        plan.counts.updated += 1;
        plan.changedDates.push(d.date);
      }
      continue;
    }
    const visitId = d.visitId ?? null;
    if (!ex) {
      plan.upserts.push({ date: d.date, status: d.status, visitId });
      plan.counts.inserted += 1;
      plan.changedDates.push(d.date);
    } else if (ex.status === d.status && ex.visitId === visitId && ex.source === "auto") {
      plan.counts.unchanged += 1;
    } else {
      plan.upserts.push({ date: d.date, status: d.status, visitId });
      plan.counts.updated += 1;
      plan.changedDates.push(d.date);
    }
  }
  return plan;
}
