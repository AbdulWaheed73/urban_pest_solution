import { describe, expect, it } from "vitest";
import {
  clientLogoUrl,
  clientSchema,
  clientStatusBodySchema,
  clientUpdateSchema,
} from "../schemas/clients";

const valid = { name: "Acme Foods", address: "12 Main Road", city: "Karachi" };

describe("clientSchema", () => {
  it("accepts a minimal payload and leaves optionals undefined", () => {
    const r = clientSchema.parse(valid);
    expect(r).toEqual(valid);
  });

  it("trims and normalises optional fields", () => {
    const r = clientSchema.parse({
      ...valid,
      name: "  Acme Foods  ",
      phone: " +92 300-1234567 ",
      email: " Ops@Acme.COM ",
      legalName: " Acme Foods (Pvt) Ltd ",
      notes: " hello ",
    });
    expect(r.name).toBe("Acme Foods");
    expect(r.phone).toBe("+92 300-1234567");
    expect(r.email).toBe("ops@acme.com");
    expect(r.legalName).toBe("Acme Foods (Pvt) Ltd");
    expect(r.notes).toBe("hello");
  });

  it("maps blank optional strings to null so edits can clear them", () => {
    const r = clientSchema.parse({ ...valid, phone: "", email: "  ", legalName: "", notes: "" });
    expect(r.phone).toBeNull();
    expect(r.email).toBeNull();
    expect(r.legalName).toBeNull();
    expect(r.notes).toBeNull();
  });

  it.each([
    ["short name", { name: "A" }],
    ["long name", { name: "x".repeat(121) }],
    ["short address", { address: "ab" }],
    ["long address", { address: "x".repeat(301) }],
    ["short city", { city: "K" }],
    ["long city", { city: "x".repeat(81) }],
    ["bad phone", { phone: "abc" }],
    ["short phone", { phone: "12345" }],
    ["bad email", { email: "not-an-email" }],
    ["long notes", { notes: "x".repeat(2001) }],
  ])("rejects %s", (_label, patch) => {
    expect(clientSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it("accepts boundary lengths", () => {
    expect(clientSchema.safeParse({ ...valid, name: "ab" }).success).toBe(true);
    expect(clientSchema.safeParse({ ...valid, name: "x".repeat(120), notes: "n".repeat(2000) }).success).toBe(true);
  });

  it("requires name, address and city", () => {
    const r = clientSchema.safeParse({});
    expect(r.success).toBe(false);
  });
});

describe("clientUpdateSchema", () => {
  it("allows a partial payload", () => {
    expect(clientUpdateSchema.parse({ city: "Lahore" })).toEqual({ city: "Lahore" });
    expect(clientUpdateSchema.parse({})).toEqual({});
  });
  it("still validates provided fields", () => {
    expect(clientUpdateSchema.safeParse({ email: "nope" }).success).toBe(false);
  });
  it("null-clears a field via blank string", () => {
    expect(clientUpdateSchema.parse({ phone: "" })).toEqual({ phone: null });
  });
});

describe("clientStatusBodySchema", () => {
  it("accepts active/inactive only", () => {
    expect(clientStatusBodySchema.safeParse({ status: "active" }).success).toBe(true);
    expect(clientStatusBodySchema.safeParse({ status: "inactive" }).success).toBe(true);
    expect(clientStatusBodySchema.safeParse({ status: "deleted" }).success).toBe(false);
  });
});

describe("clientLogoUrl", () => {
  it("is undefined without a logo and cache-busted with one", () => {
    expect(clientLogoUrl({ id: "a", logoKey: null, updatedAt: 1 })).toBeUndefined();
    expect(clientLogoUrl({ id: "a", logoKey: "clients/a/logo.png", updatedAt: 7 })).toBe(
      "/api/portal/files/logo/a?v=7",
    );
  });
});
