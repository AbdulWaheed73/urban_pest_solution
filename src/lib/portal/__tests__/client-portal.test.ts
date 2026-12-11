import { describe, expect, it } from "vitest";
import {
  clientVerificationLabel,
  formatClock,
  formatSince,
  formatTimeRange,
} from "../client-portal";

// 2026-11-28 05:14 UTC = 10:14 AM Asia/Karachi (UTC+5)
const T_IN = Date.UTC(2026, 10, 28, 5, 14);
const T_OUT = Date.UTC(2026, 10, 28, 7, 30);

describe("clientVerificationLabel", () => {
  it("maps internal states to friendly labels", () => {
    expect(clientVerificationLabel("verified")).toBe("Verified");
    expect(clientVerificationLabel("flagged")).toBe("Under review");
    expect(clientVerificationLabel("rejected")).toBe("Not accepted");
    expect(clientVerificationLabel("???")).toBe("Under review");
  });
});

describe("time formatting", () => {
  it("formats in Asia/Karachi", () => {
    expect(formatClock(T_IN)).toBe("10:14 AM");
    expect(formatSince(T_IN)).toBe("Since 10:14 AM");
  });
  it("formats ranges", () => {
    expect(formatTimeRange(T_IN, T_OUT)).toBe("10:14 AM – 12:30 PM");
    expect(formatTimeRange(T_IN, null)).toBe("10:14 AM – in progress");
    expect(formatTimeRange(null, null)).toBe("—");
  });
});
