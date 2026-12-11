import { describe, expect, it } from "vitest";
import { haversineMeters, medianPoint, withinRadius } from "../geo";

describe("geo", () => {
  it("haversine", () => {
    expect(haversineMeters({ lat: 24.86, lng: 67 }, { lat: 24.86, lng: 67 })).toBe(0);
    const d = haversineMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 });
    expect(d).toBeGreaterThan(111000);
    expect(d).toBeLessThan(111400);
  });
  it("medianPoint is component-wise and robust to outliers", () => {
    const m = medianPoint([
      { lat: 1, lng: 10 }, { lat: 2, lng: 20 }, { lat: 3, lng: 30 }, { lat: 100, lng: 5 }, { lat: 2, lng: 25 },
    ]);
    expect(m).toEqual({ lat: 2, lng: 20 });
    expect(medianPoint([{ lat: 1, lng: 1 }, { lat: 3, lng: 5 }])).toEqual({ lat: 2, lng: 3 });
    expect(() => medianPoint([])).toThrow();
  });
  it("withinRadius", () => {
    expect(withinRadius(60, 50, 10)).toBe(true);
    expect(withinRadius(61, 50, 10)).toBe(false);
  });
});
