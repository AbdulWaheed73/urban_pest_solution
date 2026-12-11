import { describe, expect, it } from "vitest";
import {
  assignmentEndSchema,
  assignmentSchema,
  assignmentUpdateSchema,
  parseAssignmentStatusFilter,
} from "../schemas/assignments";

const E = "5f1c2f0e-3b7a-4c1a-9d3e-0a1b2c3d4e5f";
const S = "6a2d3f1e-4c8b-4d2b-8e4f-1b2c3d4e5f60";
const base = { employeeId: E, siteId: S, startDate: "2026-05-01" };

describe("assignmentSchema", () => {
  it("accepts a minimal body and defaults optionals", () => {
    const r = assignmentSchema.parse(base);
    expect(r.endDate).toBeUndefined();
    expect(r.notes).toBeUndefined();
  });
  it("normalises blank end date and notes to null", () => {
    const r = assignmentSchema.parse({ ...base, endDate: "", notes: "   " });
    expect(r.endDate).toBeNull();
    expect(r.notes).toBeNull();
  });
  it("rejects bad ids, dates and long notes", () => {
    expect(assignmentSchema.safeParse({ ...base, employeeId: "x" }).success).toBe(false);
    expect(assignmentSchema.safeParse({ ...base, siteId: "" }).success).toBe(false);
    expect(assignmentSchema.safeParse({ ...base, startDate: "2026-02-30" }).success).toBe(false);
    expect(assignmentSchema.safeParse({ ...base, startDate: "05/01/2026" }).success).toBe(false);
    expect(assignmentSchema.safeParse({ ...base, notes: "a".repeat(501) }).success).toBe(false);
    expect(assignmentSchema.safeParse({ ...base, notes: "a".repeat(500) }).success).toBe(true);
  });
  it("requires endDate >= startDate and reports it on endDate", () => {
    const bad = assignmentSchema.safeParse({ ...base, endDate: "2026-04-30" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.error.issues[0].path).toEqual(["endDate"]);
    expect(assignmentSchema.safeParse({ ...base, endDate: "2026-05-01" }).success).toBe(true);
  });
});

describe("assignmentUpdateSchema", () => {
  it("accepts partial bodies and null to clear", () => {
    expect(assignmentUpdateSchema.parse({})).toEqual({});
    expect(assignmentUpdateSchema.parse({ endDate: null }).endDate).toBeNull();
    expect(assignmentUpdateSchema.parse({ notes: "" }).notes).toBeNull();
  });
  it("checks order only when both dates are present", () => {
    expect(assignmentUpdateSchema.safeParse({ endDate: "2026-01-01" }).success).toBe(true);
    expect(assignmentUpdateSchema.safeParse({ startDate: "2026-02-01", endDate: "2026-01-01" }).success).toBe(false);
  });
});

describe("assignmentEndSchema / status filter", () => {
  it("endDate optional but validated", () => {
    expect(assignmentEndSchema.parse({})).toEqual({});
    expect(assignmentEndSchema.safeParse({ endDate: "nope" }).success).toBe(false);
  });
  it("status filter defaults to active", () => {
    expect(parseAssignmentStatusFilter(null)).toBe("active");
    expect(parseAssignmentStatusFilter("bogus")).toBe("active");
    for (const s of ["active", "upcoming", "ended", "inactive", "all"]) {
      expect(parseAssignmentStatusFilter(s)).toBe(s);
    }
  });
});
