const PK_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Asia/Karachi calendar date (YYYY-MM-DD) of an instant in unix ms. */
export function toPkDate(ms: number): string {
  const parts = PK_FORMAT.formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayPk(now: number = Date.now()): string {
  return toPkDate(now);
}

export function daysInMonth(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

function parseIso(iso: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Invalid ISO date: ${iso}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

function fmt(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Sunday check from the date string alone (UTC arithmetic, no timezone drift). */
export function isSunday(isoDate: string): boolean {
  const { y, m, d } = parseIso(isoDate);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}

export function eachDateInMonth(year: number, month: number): string[] {
  const n = daysInMonth(year, month);
  const out: string[] = [];
  for (let d = 1; d <= n; d++) out.push(fmt(year, month, d));
  return out;
}

export function addDays(isoDate: string, n: number): string {
  const { y, m, d } = parseIso(isoDate);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return fmt(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Lexicographic compare is correct for zero-padded ISO dates. */
export function compareIsoDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
