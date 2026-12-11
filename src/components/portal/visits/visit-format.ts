const TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Karachi",
});

/** Unix ms -> "10:14 AM" in Asia/Karachi. */
export function formatTime(ms: number): string {
  return TIME_FMT.format(new Date(ms)).toUpperCase();
}

/** "10:14 AM → 12:02 PM", "10:14 AM → in progress", or "10:14 AM" for a single event. */
export function formatTimeRange(inAt: number | null, outAt: number | null, open = false): string {
  if (inAt === null) return "—";
  if (outAt !== null) return `${formatTime(inAt)} → ${formatTime(outAt)}`;
  return open ? `${formatTime(inAt)} → in progress` : formatTime(inAt);
}
