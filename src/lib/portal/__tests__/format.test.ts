import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatDuration, formatRelative, initials } from "../format";

describe("format", () => {
  it("formatDateTime shows Karachi time for a UTC instant", () => {
    expect(formatDateTime(Date.UTC(2026, 10, 28, 5, 14))).toBe("28 Nov 2026, 10:14 AM");
    expect(formatDateTime(Date.UTC(2026, 10, 28, 19, 5))).toBe("29 Nov 2026, 12:05 AM");
  });
  it("formatDate", () => {
    expect(formatDate("2026-11-28")).toBe("28 Nov 2026");
    expect(formatDate("2026-01-05")).toBe("5 Jan 2026");
  });
  it("formatDuration", () => {
    expect(formatDuration(80)).toBe("1h 20m");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(0)).toBe("0m");
  });
  it("formatRelative", () => {
    const now = 1_000_000_000_000;
    expect(formatRelative(now - 5 * 60_000, now)).toBe("5 minutes ago");
    expect(formatRelative(now - 3 * 3600_000, now)).toBe("3 hours ago");
  });
  it("initials", () => {
    expect(initials("Ali Raza")).toBe("AR");
    expect(initials("  madonna ")).toBe("M");
    expect(initials("")).toBe("");
  });
});
