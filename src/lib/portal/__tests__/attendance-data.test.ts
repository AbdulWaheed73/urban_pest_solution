import { describe, expect, it } from "vitest";
import { deriveAttendance } from "../attendance";
import {
  attendanceCode,
  buildMonthDays,
  computeTotals,
  mondayOffset,
  monthBounds,
  pickBestVisits,
  planDerivation,
  type PlanRow,
} from "../attendance-grid";
import { eachDateInMonth } from "../dates";

describe("pickBestVisits", () => {
  it("prefers verified over flagged over rejected per date", () => {
    const m = pickBestVisits([
      { id: "r", date: "2026-11-02", verification: "rejected", createdAt: 1 },
      { id: "f", date: "2026-11-02", verification: "flagged", createdAt: 2 },
      { id: "v", date: "2026-11-02", verification: "verified", createdAt: 3 },
      { id: "r2", date: "2026-11-03", verification: "rejected", createdAt: 1 },
      { id: "f2", date: "2026-11-04", verification: "flagged", createdAt: 1 },
      { id: "r3", date: "2026-11-04", verification: "rejected", createdAt: 0 },
    ]);
    expect(m.get("2026-11-02")).toEqual({ visitId: "v", verification: "verified" });
    expect(m.get("2026-11-03")).toEqual({ visitId: "r2", verification: "rejected" });
    expect(m.get("2026-11-04")?.visitId).toBe("f2");
  });

  it("breaks ties on earliest createdAt, then id", () => {
    const m = pickBestVisits([
      { id: "b", date: "d", verification: "verified", createdAt: 5 },
      { id: "a", date: "d", verification: "verified", createdAt: 5 },
      { id: "c", date: "d", verification: "verified", createdAt: 9 },
    ]);
    expect(m.get("d")?.visitId).toBe("a");
  });
});

describe("codes, totals, month days", () => {
  it("maps status to compact codes", () => {
    expect(["present", "absent", "leave", "off", "holiday"].map((s) => attendanceCode(s as never))).toEqual([
      "P",
      "A",
      "L",
      "O",
      "H",
    ]);
    expect(attendanceCode(null)).toBe("-");
  });

  it("hides days before joining, after ending and in the future; counts unmarked only for due days", () => {
    const rows = new Map([
      ["2026-11-16", { status: "present" as const, source: "auto" as const, visitId: "v", note: null }],
      ["2026-11-10", { status: "absent" as const, source: "auto" as const, visitId: null, note: null }], // before join: ignored
      ["2026-11-29", { status: "absent" as const, source: "auto" as const, visitId: null, note: null }], // future: ignored
    ]);
    const days = buildMonthDays({
      year: 2026,
      month: 11,
      joinedOn: "2026-11-16",
      endedOn: null,
      today: "2026-11-18",
      rows,
    });
    expect(days).toHaveLength(30);
    expect(days.find((d) => d.date === "2026-11-10")).toMatchObject({ status: null, inEmployment: false });
    expect(days.find((d) => d.date === "2026-11-29")).toMatchObject({ status: null, future: true });
    // 16 present; 17 and 18 employed + due but no row -> unmarked
    expect(computeTotals(days)).toEqual({ present: 1, absent: 0, leave: 0, off: 0, holiday: 0, unmarked: 2 });
  });

  it("respects ended_on", () => {
    const days = buildMonthDays({ year: 2026, month: 11, joinedOn: "2020-01-01", endedOn: "2026-11-20", today: "2026-11-28", rows: new Map() });
    expect(days.filter((d) => d.inEmployment)).toHaveLength(20);
    expect(computeTotals(days).unmarked).toBe(20);
  });

  it("month helpers", () => {
    expect(monthBounds(2026, 2)).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(mondayOffset(2026, 11)).toBe(6); // 1 Nov 2026 is a Sunday
    expect(mondayOffset(2026, 6)).toBe(0); // 1 Jun 2026 is a Monday
  });
});

const dates = eachDateInMonth(2026, 11);
const emp = { joinedOn: "2020-01-01", endedOn: null };
const noRows = new Map<string, PlanRow>();

describe("derivation scenarios (SPEC 5.4)", () => {
  it("keeps a manual Sunday present and never re-derives it", () => {
    const existing = new Map([
      ["2026-11-08", { status: "present" as const, source: "manual" as const }],
    ]);
    const r = deriveAttendance({ employee: emp, dates, holidays: new Set(), existing, visits: new Map() });
    expect(r.find((d) => d.date === "2026-11-08")).toBeUndefined(); // untouched: no write
    expect(r.find((d) => d.date === "2026-11-15")?.status).toBe("off"); // other Sundays still off
  });

  it("holiday beats a verified visit", () => {
    const r = deriveAttendance({
      employee: emp,
      dates,
      holidays: new Set(["2026-11-09"]),
      existing: new Map(),
      visits: new Map([["2026-11-09", { visitId: "v", verification: "verified" as const }]]),
    });
    expect(r.find((d) => d.date === "2026-11-09")).toEqual({ date: "2026-11-09", status: "holiday", source: "auto" });
  });

  it("manual row beats a holiday too", () => {
    const r = deriveAttendance({
      employee: emp,
      dates,
      holidays: new Set(["2026-11-09"]),
      existing: new Map([["2026-11-09", { status: "leave" as const, source: "manual" as const }]]),
      visits: new Map(),
    });
    expect(r.find((d) => d.date === "2026-11-09")).toBeUndefined();
  });
});

describe("planDerivation", () => {
  const base = { employee: emp, dates, holidays: new Set<string>(), visits: new Map(), today: "2026-11-28", settleToday: false };

  it("counts inserted / updated / unchanged and is idempotent", () => {
    const visits = new Map([["2026-11-02", { visitId: "v1", verification: "verified" as const }]]);
    const first = planDerivation({ ...base, dates: ["2026-11-01", "2026-11-02", "2026-11-03"], existing: noRows, visits });
    expect(first.counts).toEqual({ inserted: 3, updated: 0, unchanged: 0 });
    expect(first.upserts.map((u) => u.status)).toEqual(["off", "present", "absent"]);

    const existing = new Map<string, PlanRow>(
      first.upserts.map((u, i) => [u.date, { id: `r${i}`, date: u.date, status: u.status, source: "auto", visitId: u.visitId }]),
    );
    const second = planDerivation({ ...base, dates: ["2026-11-01", "2026-11-02", "2026-11-03"], existing, visits });
    expect(second.counts).toEqual({ inserted: 0, updated: 0, unchanged: 3 });
    expect(second.upserts).toHaveLength(0);

    // visit now rejected -> present flips to absent
    const rej = new Map([["2026-11-02", { visitId: "v1", verification: "rejected" as const }]]);
    const third = planDerivation({ ...base, dates: ["2026-11-02"], existing, visits: rej });
    expect(third.counts).toEqual({ inserted: 0, updated: 1, unchanged: 0 });
    expect(third.upserts[0]).toMatchObject({ date: "2026-11-02", status: "absent", visitId: null });
  });

  it("never derives future dates", () => {
    const p = planDerivation({ ...base, existing: noRows, today: "2026-11-10", settleToday: true });
    expect(Math.max(...p.upserts.map((u) => Number(u.date.slice(8))))).toBe(10);
  });

  it("does not stamp absent on an unsettled today, but does once settled", () => {
    const one = { ...base, dates: ["2026-11-27"], today: "2026-11-27", existing: noRows };
    expect(planDerivation(one).upserts).toHaveLength(0);
    expect(planDerivation({ ...one, settleToday: true }).upserts[0].status).toBe("absent");
  });

  it("removes a stale auto row when an unsettled today would flip to absent", () => {
    const existing = new Map<string, PlanRow>([
      ["2026-11-27", { id: "x", date: "2026-11-27", status: "present", source: "auto", visitId: "v" }],
    ]);
    const p = planDerivation({ ...base, dates: ["2026-11-27"], today: "2026-11-27", existing });
    expect(p.deleteIds).toEqual(["x"]);
    expect(p.upserts).toHaveLength(0);
  });

  it("respects the employment window (joined 16th, ended 20th)", () => {
    const p = planDerivation({
      ...base,
      employee: { joinedOn: "2026-11-16", endedOn: "2026-11-20" },
      existing: noRows,
    });
    expect(p.upserts.map((u) => u.date)).toEqual(["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"]);
  });
});
