/** Pure helpers for the client-facing portal: friendly labels, no internal jargon. */

export type ClientVerificationLabel = "Verified" | "Under review" | "Not accepted";

/** Internal verification state -> what a customer sees. Unknown values read as "Under review". */
export function clientVerificationLabel(verification: string): ClientVerificationLabel {
  if (verification === "verified") return "Verified";
  if (verification === "rejected") return "Not accepted";
  return "Under review";
}

const TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Karachi",
});

/** Unix ms -> "10:14 AM" in Asia/Karachi. */
export function formatClock(ms: number): string {
  const parts = TIME_FMT.formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("hour")}:${get("minute")} ${get("dayPeriod").toUpperCase()}`;
}

/** "Since 10:14 AM". */
export function formatSince(ms: number): string {
  return `Since ${formatClock(ms)}`;
}

/** "10:14 AM – 12:30 PM", or "10:14 AM – in progress" when not checked out. */
export function formatTimeRange(inMs: number | null, outMs: number | null): string {
  if (inMs === null) return "—";
  return `${formatClock(inMs)} – ${outMs === null ? "in progress" : formatClock(outMs)}`;
}
