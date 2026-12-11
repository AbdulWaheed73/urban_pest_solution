import { describe, expect, it } from "vitest";
import { addDays, compareIsoDates, daysInMonth, eachDateInMonth, isSunday, todayPk, toPkDate } from "../dates";

describe("dates", () => {
  it("toPkDate crosses UTC midnight", () => {
    expect(toPkDate(Date.parse("2026-11-28T20:30:00Z"))).toBe("2026-11-29");
    expect(toPkDate(Date.parse("2026-11-28T18:59:59Z"))).toBe("2026-11-28");
    expect(toPkDate(Date.parse("2026-11-28T19:00:00Z"))).toBe("2026-11-29");
    expect(todayPk(Date.parse("2026-12-31T20:00:00Z"))).toBe("2027-01-01");
  });
  it("daysInMonth handles leap years", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2025, 2)).toBe(28);
    expect(daysInMonth(2026, 11)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
  it("isSunday", () => {
    expect(isSunday("2026-11-29")).toBe(true);
    expect(isSunday("2026-11-28")).toBe(false);
    expect(isSunday("2024-02-25")).toBe(true);
  });
  it("eachDateInMonth", () => {
    const feb = eachDateInMonth(2024, 2);
    expect(feb).toHaveLength(29);
    expect(feb[0]).toBe("2024-02-01");
    expect(feb[28]).toBe("2024-02-29");
    expect(eachDateInMonth(2025, 2)).toHaveLength(28);
  });
  it("addDays and compare", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(compareIsoDates("2026-01-01", "2026-01-02")).toBe(-1);
    expect(compareIsoDates("2026-01-02", "2026-01-02")).toBe(0);
    expect(compareIsoDates("2026-02-01", "2026-01-02")).toBe(1);
  });
});
