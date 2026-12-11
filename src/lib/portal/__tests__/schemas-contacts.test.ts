import { describe, expect, it } from "vitest";
import { contactSchema, contactUpdateSchema, loginToggleSchema } from "../schemas/contacts";

describe("contactSchema", () => {
  it("accepts a minimal contact and defaults isPrimary to false", () => {
    const r = contactSchema.parse({ name: "Ali Khan" });
    expect(r.name).toBe("Ali Khan");
    expect(r.isPrimary).toBe(false);
    expect(r.email).toBeUndefined();
  });
  it("trims, lowercases email and nulls blanks", () => {
    const r = contactSchema.parse({ name: " Ali Khan ", role: "", phone: "", email: " ALI@Example.COM ", isPrimary: true });
    expect(r).toMatchObject({ name: "Ali Khan", role: null, phone: null, email: "ali@example.com", isPrimary: true });
  });
  it("rejects bad name, role, phone, email", () => {
    expect(contactSchema.safeParse({ name: "A" }).success).toBe(false);
    expect(contactSchema.safeParse({ name: "x".repeat(81) }).success).toBe(false);
    expect(contactSchema.safeParse({ name: "Ali", role: "r".repeat(61) }).success).toBe(false);
    expect(contactSchema.safeParse({ name: "Ali", phone: "abc" }).success).toBe(false);
    expect(contactSchema.safeParse({ name: "Ali", phone: "123" }).success).toBe(false);
    expect(contactSchema.safeParse({ name: "Ali", email: "nope" }).success).toBe(false);
  });
  it("accepts a valid phone", () => {
    expect(contactSchema.safeParse({ name: "Ali", phone: "+92 300 1234567" }).success).toBe(true);
  });
});

describe("contactUpdateSchema", () => {
  it("allows partial bodies", () => {
    expect(contactUpdateSchema.parse({ role: "Manager" })).toEqual({ role: "Manager" });
  });
  it("blank clears (null)", () => {
    expect(contactUpdateSchema.parse({ email: "" })).toEqual({ email: null });
  });
});

describe("loginToggleSchema", () => {
  it("requires a boolean", () => {
    expect(loginToggleSchema.parse({ active: false })).toEqual({ active: false });
    expect(loginToggleSchema.safeParse({ active: "yes" }).success).toBe(false);
    expect(loginToggleSchema.safeParse({}).success).toBe(false);
  });
});
