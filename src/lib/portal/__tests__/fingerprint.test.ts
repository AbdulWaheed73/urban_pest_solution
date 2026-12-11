import { describe, expect, it } from "vitest";
import { FLAG_THRESHOLD, scoreFingerprint, type FingerprintSample } from "../fingerprint";

const now = Date.parse("2026-11-28T10:00:00Z");

describe("scoreFingerprint", () => {
  it("realistic jittery samples score below threshold", () => {
    const samples: FingerprintSample[] = [0, 1, 2, 3, 4].map((i) => ({
      lat: 24.860123 + i * 0.000011,
      lng: 67.001234 - i * 0.000007,
      accuracy: 12.3 + i * 1.7,
      altitude: 10 + i,
      speed: 0.1,
      heading: 90,
      timestamp: now + i * 3000,
    }));
    const r = scoreFingerprint({ samples, motionVariance: 0.8, previousPointsAtSite: [{ lat: 24.9, lng: 67.1 }], clientTimeMs: now + 1000, serverTimeMs: now });
    expect(r.score).toBeLessThan(FLAG_THRESHOLD);
    expect(r.reasons).toEqual([]);
  });
  it("five identical points with round accuracy flag", () => {
    const samples: FingerprintSample[] = Array.from({ length: 5 }, (_, i) => ({
      lat: 24.86, lng: 67.0, accuracy: 10, altitude: null, speed: null, heading: null, timestamp: now + i,
    }));
    const r = scoreFingerprint({ samples, motionVariance: null, previousPointsAtSite: [], clientTimeMs: null, serverTimeMs: now });
    expect(r.score).toBeGreaterThanOrEqual(FLAG_THRESHOLD);
    expect(r.reasons).toEqual(expect.arrayContaining(["identical_samples", "identical_accuracy", "round_accuracy", "no_altitude_speed_heading"]));
  });
  it("individual rules and cap", () => {
    const samples: FingerprintSample[] = Array.from({ length: 5 }, () => ({
      lat: 1, lng: 2, accuracy: 1, altitude: null, speed: null, heading: null, timestamp: now,
    }));
    const r = scoreFingerprint({ samples, motionVariance: 0, previousPointsAtSite: [{ lat: 1, lng: 2 }], clientTimeMs: now - 10 * 60_000, serverTimeMs: now });
    expect(r.score).toBe(100);
    expect(r.reasons).toEqual(expect.arrayContaining(["implausible_accuracy", "no_motion", "repeat_of_previous_fix", "clock_skew"]));
  });
  it("no_motion only when permission granted", () => {
    const s: FingerprintSample[] = [{ lat: 1, lng: 2, accuracy: 7, altitude: 1, speed: 0, heading: 0, timestamp: now }];
    const base = { samples: s, previousPointsAtSite: [], clientTimeMs: null, serverTimeMs: now };
    expect(scoreFingerprint({ ...base, motionVariance: null }).reasons).not.toContain("no_motion");
    expect(scoreFingerprint({ ...base, motionVariance: 0 }).reasons).toContain("no_motion");
  });
  it("round_accuracy fires independently of identical_accuracy", () => {
    const samples: FingerprintSample[] = [5, 10, 20, 50, 100].map((accuracy, i) => ({
      lat: 24.86 + i * 0.00001, lng: 67 + i * 0.00001, accuracy, altitude: 1, speed: 0, heading: 0, timestamp: now + i,
    }));
    const r = scoreFingerprint({ samples, motionVariance: 0.5, previousPointsAtSite: [], clientTimeMs: null, serverTimeMs: now });
    expect(r.reasons).toEqual(["round_accuracy"]);
    expect(r.score).toBe(10);
  });
});
