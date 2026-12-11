import { describe, expect, it } from "vitest";
import {
  employeeLoginSchema,
  employeeSchema,
  employeeUpdateSchema,
  formatCnicInput,
  normaliseCnic,
} from "../schemas/employees";

const valid = { fullName: "Bilal Ahmed", phone: "0300 1234567", joinedOn: "2026-01-05", baseSalary: 45000 };

describe("normaliseCnic", () => {
  it("formats 13 digits", () => {
    expect(normaliseCnic("3520212345671")).toBe("35202-1234567-1");
  });
  it("keeps already formatted values", () => {
    expect(normaliseCnic(" 35202-1234567-1 ")).toBe("35202-1234567-1");
  });
  it("rejects wrong length, letters and misplaced dashes", () => {
    expect(normaliseCnic("352021234567")).toBeNull();
    expect(normaliseCnic("35202123456712")).toBeNull();
    expect(normaliseCnic("3520a-1234567-1")).toBeNull();
    expect(normaliseCnic("352-021234567-1")).toBeNull();
  });
});

describe("formatCnicInput", () => {
  it("inserts dashes progressively and caps at 13 digits", () => {
    expect(formatCnicInput("352")).toBe("352");
    expect(formatCnicInput("352021")).toBe("35202-1");
    expect(formatCnicInput("3520212345671")).toBe("35202-1234567-1");
    expect(formatCnicInput("35202-1234567-199")).toBe("35202-1234567-1");
  });
});

describe("employeeSchema", () => {
  it("accepts a minimal employee", () => {
    const r = employeeSchema.parse(valid);
    expect(r).toMatchObject({ fullName: "Bilal Ahmed", baseSalary: 45000 });
    expect(r.cnic).toBeUndefined();
  });
  it("normalises the CNIC and nulls blanks", () => {
    const r = employeeSchema.parse({ ...valid, cnic: "3520212345671", designation: "", endedOn: "" });
    expect(r).toMatchObject({ cnic: "35202-1234567-1", designation: null, endedOn: null });
    expect(employeeSchema.parse({ ...valid, cnic: null }).cnic).toBeNull();
  });
  it("rejects a bad CNIC", () => {
    expect(employeeSchema.safeParse({ ...valid, cnic: "12345" }).success).toBe(false);
  });
  it("requires endedOn >= joinedOn", () => {
    expect(employeeSchema.safeParse({ ...valid, endedOn: "2026-01-04" }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, endedOn: "2026-01-05" }).success).toBe(true);
    expect(employeeSchema.safeParse({ ...valid, endedOn: "2026-06-30" }).success).toBe(true);
  });
  it("requires a real calendar date", () => {
    expect(employeeSchema.safeParse({ ...valid, joinedOn: "2026-02-30" }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, joinedOn: "05/01/2026" }).success).toBe(false);
  });
  it("requires salary > 0 and an integer", () => {
    expect(employeeSchema.safeParse({ ...valid, baseSalary: 0 }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, baseSalary: -5 }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, baseSalary: 100.5 }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, baseSalary: "45000" }).success).toBe(false);
  });
  it("validates name, phone and designation", () => {
    expect(employeeSchema.safeParse({ ...valid, fullName: "A" }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, fullName: "x".repeat(121) }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, phone: "abc" }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, phone: undefined }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, designation: "d".repeat(81) }).success).toBe(false);
  });
});

describe("employeeUpdateSchema", () => {
  it("allows partial bodies", () => {
    expect(employeeUpdateSchema.parse({ baseSalary: 50000 })).toEqual({ baseSalary: 50000 });
  });
  it("still checks date order when both are sent", () => {
    expect(employeeUpdateSchema.safeParse({ joinedOn: "2026-03-01", endedOn: "2026-02-01" }).success).toBe(false);
    expect(employeeUpdateSchema.safeParse({ endedOn: "2026-02-01" }).success).toBe(true);
  });
  it("still rejects a zero salary", () => {
    expect(employeeUpdateSchema.safeParse({ baseSalary: 0 }).success).toBe(false);
  });
});

describe("employeeLoginSchema", () => {
  it("lowercases and validates the email", () => {
    expect(employeeLoginSchema.parse({ email: " Bilal@Example.com " }).email).toBe("bilal@example.com");
    expect(employeeLoginSchema.safeParse({ email: "nope" }).success).toBe(false);
  });
});
