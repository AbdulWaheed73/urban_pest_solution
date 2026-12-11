import { describe, expect, it } from "vitest";
import { dayGroupLabel, formatClock, formatElapsed, formatLongDay, groupByDate } from "../me-helpers";

describe("me helpers", () => {
  it("labels day groups", () => {
    expect(dayGroupLabel("2026-11-28", "2026-11-28")).toBe("Today");
    expect(dayGroupLabel("2026-11-27", "2026-11-28")).toBe("Yesterday");
    expect(dayGroupLabel("2026-10-31", "2026-11-01")).toBe("Yesterday");
    expect(dayGroupLabel("2026-11-25", "2026-11-28")).toBe("Wed, 25 Nov");
  });
  it("formats the long day", () => {
    expect(formatLongDay("2026-11-28")).toBe("Saturday, 28 Nov");
  });
  it("formats elapsed time", () => {
    expect(formatElapsed(0)).toBe("0:00");
    expect(formatElapsed(-5000)).toBe("0:00");
    expect(formatElapsed(65_000)).toBe("1:05");
    expect(formatElapsed(3_725_000)).toBe("1:02:05");
  });
  it("formats Karachi clock", () => {
    expect(formatClock(Date.UTC(2026, 10, 28, 5, 14))).toBe("10:14 AM");
  });
  it("groups consecutive dates", () => {
    const g = groupByDate([{ date: "a" }, { date: "a" }, { date: "b" }]);
    expect(g.map((x) => [x.date, x.rows.length])).toEqual([["a", 2], ["b", 1]]);
  });
});
