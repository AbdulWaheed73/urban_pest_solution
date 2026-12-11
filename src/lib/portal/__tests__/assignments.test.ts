import { describe, expect, it } from "vitest";
import { assignmentStatus, isAssignmentActiveOn, rangesOverlap } from "../assignments";

describe("rangesOverlap", () => {
  it("detects overlap and gaps for closed ranges", () => {
    expect(rangesOverlap("2026-01-01", "2026-01-10", "2026-01-05", "2026-01-20")).toBe(true);
    expect(rangesOverlap("2026-01-05", "2026-01-20", "2026-01-01", "2026-01-10")).toBe(true);
    expect(rangesOverlap("2026-01-01", "2026-01-31", "2026-01-10", "2026-01-12")).toBe(true);
    expect(rangesOverlap("2026-01-01", "2026-01-10", "2026-01-11", "2026-01-20")).toBe(false);
    expect(rangesOverlap("2026-01-11", "2026-01-20", "2026-01-01", "2026-01-10")).toBe(false);
  });
  it("treats boundaries as inclusive", () => {
    expect(rangesOverlap("2026-01-01", "2026-01-10", "2026-01-10", "2026-01-15")).toBe(true);
    expect(rangesOverlap("2026-01-10", "2026-01-15", "2026-01-01", "2026-01-10")).toBe(true);
  });
  it("treats null end as open-ended", () => {
    expect(rangesOverlap("2026-01-01", null, "2030-01-01", "2030-01-02")).toBe(true);
    expect(rangesOverlap("2026-01-01", null, "2025-01-01", "2025-12-31")).toBe(false);
    expect(rangesOverlap("2025-01-01", "2025-12-31", "2026-01-01", null)).toBe(false);
    expect(rangesOverlap("2025-01-01", "2026-01-01", "2026-01-01", null)).toBe(true);
    expect(rangesOverlap("2026-01-01", null, "2027-01-01", null)).toBe(true);
  });
});

describe("isAssignmentActiveOn", () => {
  const a = { startDate: "2026-03-01", endDate: "2026-03-31", isActive: true };
  it("is inclusive on both ends", () => {
    expect(isAssignmentActiveOn(a, "2026-03-01")).toBe(true);
    expect(isAssignmentActiveOn(a, "2026-03-31")).toBe(true);
    expect(isAssignmentActiveOn(a, "2026-02-28")).toBe(false);
    expect(isAssignmentActiveOn(a, "2026-04-01")).toBe(false);
  });
  it("open-ended stays active; disabled never is", () => {
    expect(isAssignmentActiveOn({ ...a, endDate: null }, "2040-01-01")).toBe(true);
    expect(isAssignmentActiveOn({ ...a, isActive: false }, "2026-03-15")).toBe(false);
  });
});

describe("assignmentStatus", () => {
  const base = { startDate: "2026-03-10", endDate: "2026-03-20", isActive: true };
  it("derives upcoming / active / ended from the date", () => {
    expect(assignmentStatus(base, "2026-03-09")).toBe("upcoming");
    expect(assignmentStatus(base, "2026-03-10")).toBe("active");
    expect(assignmentStatus(base, "2026-03-20")).toBe("active");
    expect(assignmentStatus(base, "2026-03-21")).toBe("ended");
    expect(assignmentStatus({ ...base, endDate: null }, "2099-01-01")).toBe("active");
  });
  it("disabled wins over every date", () => {
    for (const d of ["2026-03-01", "2026-03-15", "2026-04-01"]) {
      expect(assignmentStatus({ ...base, isActive: false }, d)).toBe("inactive");
    }
  });
});
