/** Pure helpers for the client visits and photos pages: no server imports, safe in client components. */
import { daysInMonth } from "./dates";
import { clientVerificationLabel, formatClock } from "./client-portal";

export type ClientConfirmation = "none" | "confirmed" | "disputed";
export type ClientVisitStatusFilter = "all" | "needs_confirmation" | "confirmed" | "disputed";
export type ClientVisitStatus = "open" | "closed" | "auto_closed";

export const CLIENT_STATUS_FILTERS: ReadonlyArray<{ value: ClientVisitStatusFilter; label: string }> = [
  { value: "all", label: "All visits" },
  { value: "needs_confirmation", label: "Needs your confirmation" },
  { value: "confirmed", label: "Confirmed" },
  { value: "disputed", label: "Disputed" },
];

export function parseClientStatusFilter(raw: string | null | undefined): ClientVisitStatusFilter {
  return raw === "needs_confirmation" || raw === "confirmed" || raw === "disputed" ? raw : "all";
}

/** Rows must be ordered newest first; the first row decides (a later answer supersedes an earlier one). */
export function latestConfirmation(rows: ReadonlyArray<{ action: string }>): ClientConfirmation {
  const a = rows[0]?.action;
  return a === "confirm" ? "confirmed" : a === "dispute" ? "disputed" : "none";
}

/** Orders confirmations newest first with a stable id tiebreak, then reduces. */
export function reduceConfirmation(
  rows: ReadonlyArray<{ action: string; createdAt: number; id: string }>,
): ClientConfirmation {
  const sorted = [...rows].sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
  return latestConfirmation(sorted);
}

/** Copy for the confirmation chip. */
export function confirmationChipLabel(confirmation: ClientConfirmation, isOpen: boolean): string | null {
  if (isOpen) return null;
  if (confirmation === "confirmed") return "Confirmed";
  if (confirmation === "disputed") return "Disputed";
  return "Please confirm";
}

/** What a customer reads for the verification result. */
export function clientVisitExplanation(verification: string): string | null {
  if (verification === "flagged") return "Our system is double-checking this visit. You can still confirm or query it.";
  if (verification === "rejected") return "Visit not accepted on arrival";
  return null;
}

export { clientVerificationLabel };

/** "10:14 AM – 12:30 PM"; "10:14 AM – on site" while open; just the arrival when there is no departure. */
export function visitTimeRange(inMs: number | null, outMs: number | null, isOpen: boolean): string {
  if (inMs === null) return "—";
  if (outMs !== null) return `${formatClock(inMs)} – ${formatClock(outMs)}`;
  return isOpen ? `${formatClock(inMs)} – on site` : formatClock(inMs);
}

/** Groups already-ordered items by `date`, preserving order. */
export function groupByDateKey<T extends { date: string }>(items: T[]): Array<{ date: string; items: T[] }> {
  const groups: Array<{ date: string; items: T[] }> = [];
  for (const it of items) {
    const last = groups[groups.length - 1];
    if (last && last.date === it.date) last.items.push(it);
    else groups.push({ date: it.date, items: [it] });
  }
  return groups;
}

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2026-11" -> inclusive date range; invalid input falls back to the month of `today`. */
export function monthRange(month: string | null | undefined, today: string): { month: string; from: string; to: string } {
  const m = month && MONTH_RE.exec(month);
  const key = m ? month : today.slice(0, 7);
  const [y, mo] = key.split("-").map(Number);
  return { month: key, from: `${key}-01`, to: `${key}-${String(daysInMonth(y, mo)).padStart(2, "0")}` };
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

const MONTH_FMT = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export function formatMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return MONTH_FMT.format(new Date(Date.UTC(y, m - 1, 1)));
}
