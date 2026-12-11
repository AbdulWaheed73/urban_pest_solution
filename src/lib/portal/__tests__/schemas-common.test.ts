import { describe, expect, it } from "vitest";
import { emailSchema, idSchema, isoDateSchema, paginationSchema, phoneSchema, pkrSchema } from "../schemas/common";

describe("common schemas", () => {
  it("idSchema", () => {
    expect(idSchema.safeParse(crypto.randomUUID()).success).toBe(true);
    expect(idSchema.safeParse("abc").success).toBe(false);
  });
  it("isoDateSchema", () => {
    expect(isoDateSchema.safeParse("2026-11-28").success).toBe(true);
    expect(isoDateSchema.safeParse("28-11-2026").success).toBe(false);
  });
  it("pkrSchema", () => {
    expect(pkrSchema.safeParse(0).success).toBe(true);
    expect(pkrSchema.safeParse(-1).success).toBe(false);
    expect(pkrSchema.safeParse(1.5).success).toBe(false);
  });
  it("phoneSchema", () => {
    expect(phoneSchema.safeParse("+92 300-1234567").success).toBe(true);
    expect(phoneSchema.safeParse("0300 1234567").success).toBe(true);
    expect(phoneSchema.safeParse("12345").success).toBe(false);
    expect(phoneSchema.safeParse("abc1234567").success).toBe(false);
    expect(phoneSchema.safeParse("1234567890123456").success).toBe(false);
  });
  it("emailSchema lowercases", () => {
    expect(emailSchema.parse(" A@B.com ")).toBe("a@b.com");
    expect(emailSchema.safeParse("nope").success).toBe(false);
  });
  it("paginationSchema", () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, pageSize: 20, q: "" });
    expect(paginationSchema.safeParse({ pageSize: "500" }).success).toBe(false);
    expect(paginationSchema.parse({ page: "3" }).page).toBe(3);
  });
});
