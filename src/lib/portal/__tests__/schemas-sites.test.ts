import { describe, expect, it } from "vitest";
import { siteSchema, siteStatusBodySchema, siteUpdateSchema } from "../schemas/sites";

const valid = { name: "Main Gate", address: "12 Canal Road", lat: 31.5204, lng: 74.3587 };

describe("siteSchema", () => {
  it("defaults radius to 50 and trims text", () => {
    const r = siteSchema.parse({ ...valid, name: "  Main Gate  " });
    expect(r.radiusM).toBe(50);
    expect(r.name).toBe("Main Gate");
  });

  it.each([
    ["short name", { name: "A" }],
    ["long name", { name: "x".repeat(121) }],
    ["short address", { address: "ab" }],
    ["long address", { address: "x".repeat(301) }],
    ["lat too high", { lat: 90.1 }],
    ["lat too low", { lat: -90.1 }],
    ["lng too high", { lng: 180.1 }],
    ["lng too low", { lng: -180.1 }],
    ["radius too small", { radiusM: 19 }],
    ["radius too large", { radiusM: 501 }],
    ["fractional radius", { radiusM: 50.5 }],
    ["string lat", { lat: "31.5" }],
  ])("rejects %s", (_l, patch) => {
    expect(siteSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it("accepts boundaries", () => {
    expect(siteSchema.safeParse({ ...valid, lat: -90, lng: 180, radiusM: 20 }).success).toBe(true);
    expect(siteSchema.safeParse({ ...valid, lat: 90, lng: -180, radiusM: 500 }).success).toBe(true);
  });

  it("requires name, address, lat and lng", () => {
    expect(siteSchema.safeParse({}).success).toBe(false);
  });
});

describe("siteUpdateSchema", () => {
  it("allows partial payloads and still validates provided fields", () => {
    expect(siteUpdateSchema.parse({ name: "Back Gate" })).toEqual({ name: "Back Gate" });
    expect(siteUpdateSchema.safeParse({ lat: 100 }).success).toBe(false);
  });
});

describe("siteStatusBodySchema", () => {
  it("requires a boolean", () => {
    expect(siteStatusBodySchema.safeParse({ isActive: false }).success).toBe(true);
    expect(siteStatusBodySchema.safeParse({ isActive: "no" }).success).toBe(false);
  });
});
