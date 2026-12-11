import { describe, expect, it } from "vitest";
import { autoCloseDurationMin, autoCloseVerification, isStaleOpenVisit, MAX_OPEN_MS } from "../jobs/auto-close-rules";

const H = 3600_000;
const NOW = 1_800_000_000_000;

describe("isStaleOpenVisit", () => {
  it("qualifies only visits older than maxOpenMs", () => {
    expect(isStaleOpenVisit(NOW - 20 * H, NOW)).toBe(true);
    expect(isStaleOpenVisit(NOW - 1 * H, NOW)).toBe(false);
    expect(isStaleOpenVisit(NOW - MAX_OPEN_MS, NOW)).toBe(false); // exactly 14h is not yet stale
    expect(isStaleOpenVisit(NOW - MAX_OPEN_MS - 1, NOW)).toBe(true);
  });
  it("honours a custom limit", () => {
    expect(isStaleOpenVisit(NOW - 2 * H, NOW, H)).toBe(true);
  });
});

describe("autoCloseDurationMin", () => {
  it("caps at the open limit", () => {
    expect(autoCloseDurationMin(NOW - 20 * H, NOW)).toBe(840);
    expect(autoCloseDurationMin(NOW - 15 * H, NOW)).toBe(840);
  });
  it("rounds and never goes negative", () => {
    expect(autoCloseDurationMin(NOW - 14 * H - 1000, NOW)).toBe(840);
    expect(autoCloseDurationMin(NOW + H, NOW)).toBe(0);
    expect(autoCloseDurationMin(NOW - 90_000, NOW, 10 * H)).toBe(2); // 1.5 min rounds to 2
  });
});

describe("autoCloseVerification", () => {
  it("flags unless rejected", () => {
    expect(autoCloseVerification("verified")).toBe("flagged");
    expect(autoCloseVerification("flagged")).toBe("flagged");
    expect(autoCloseVerification("rejected")).toBe("rejected");
  });
  it("is idempotent", () => {
    for (const v of ["verified", "flagged", "rejected"] as const) {
      const once = autoCloseVerification(v);
      expect(autoCloseVerification(once)).toBe(once);
    }
  });
});
