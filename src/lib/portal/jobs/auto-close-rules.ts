/** Pure auto-close rules (no server-only imports, unit tested). */
export const MAX_OPEN_MS = 14 * 3600_000;
export const LOGIN_ATTEMPT_RETENTION_MS = 30 * 24 * 3600_000;

/** A visit qualifies for auto-close when it checked in strictly more than `maxOpenMs` ago. */
export function isStaleOpenVisit(inServerTime: number, now: number, maxOpenMs: number = MAX_OPEN_MS): boolean {
  return inServerTime < now - maxOpenMs;
}

/** Whole minutes from check-in to `now`, capped at the open limit, never negative. */
export function autoCloseDurationMin(inServerTime: number, now: number, maxOpenMs: number = MAX_OPEN_MS): number {
  const raw = Math.round((now - inServerTime) / 60000);
  return Math.max(0, Math.min(raw, Math.round(maxOpenMs / 60000)));
}

/** Flagged unless already rejected. Never upgrades. */
export function autoCloseVerification(current: "verified" | "flagged" | "rejected"): "flagged" | "rejected" {
  return current === "rejected" ? "rejected" : "flagged";
}

