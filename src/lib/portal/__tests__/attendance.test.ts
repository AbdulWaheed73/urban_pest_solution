import { describe, expect, it } from "vitest";
import { eachDateInMonth } from "../dates";
import { deriveAttendance } from "../attendance";

const dates = eachDateInMonth(2026, 11);
const emp = { joinedOn: "2020-01-01" };
const get = (r: ReturnType<typeof deriveAttendance>, d: string) => r.find((x) => x.date === d);

describe("deriveAttendance", () => {
  it("applies rules in order", () => {
    const r = deriveAttendance({
      employee: emp, dates,
      holidays: new Set(["2026-11-09"]),
      existing: new Map(),
      visits: new Map([
        ["2026-11-02", { visitId: "v1", verification: "verified" as const }],
        ["2026-11-03", { visitId: "v2", verification: "flagged" as const }],
        ["2026-11-04", { visitId: "v3", verification: "rejected" as const }],
        ["2026-11-09", { visitId: "v4", verification: "verified" as const }],
      ]),
    });
    expect(r).toHaveLength(30);
    expect(get(r, "2026-11-02")).toEqual({ date: "2026-11-02", status: "present", source: "auto", visitId: "v1" });
    expect(get(r, "2026-11-03")?.status).toBe("present");
    expect(get(r, "2026-11-04")?.status).toBe("absent");
    expect(get(r, "2026-11-05")?.status).toBe("absent");
    expect(get(r, "2026-11-09")?.status).toBe("holiday");
    expect(get(r, "2026-11-08")?.status).toBe("off");
    expect(r.every((x) => x.source === "auto")).toBe(true);
  });
  it("Sunday is never absent", () => {
    const r = deriveAttendance({ employee: emp, dates, holidays: new Set(), existing: new Map(), visits: new Map() });
    for (const d of ["2026-11-01", "2026-11-08", "2026-11-15", "2026-11-22", "2026-11-29"]) {
      expect(get(r, d)?.status).toBe("off");
    }
  });
  it("manual rows win, including a manual Sunday present", () => {
    const r = deriveAttendance({
      employee: emp, dates, holidays: new Set(),
      existing: new Map([
        ["2026-11-29", { status: "present" as const, source: "manual" as const }],
        ["2026-11-02", { status: "leave" as const, source: "manual" as const }],
        ["2026-11-03", { status: "absent" as const, source: "auto" as const }],
      ]),
      visits: new Map(),
    });
    expect(get(r, "2026-11-29")).toBeUndefined();
    expect(get(r, "2026-11-02")).toBeUndefined();
    expect(get(r, "2026-11-03")?.status).toBe("absent"); // auto rows are recomputed
  });
  it("skips dates outside employment", () => {
    const r = deriveAttendance({
      employee: { joinedOn: "2026-11-16", endedOn: "2026-11-20" }, dates,
      holidays: new Set(), existing: new Map(), visits: new Map(),
    });
    expect(r.map((x) => x.date)).toEqual(["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"]);
  });
});
