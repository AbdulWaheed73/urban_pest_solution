import { describe, expect, it } from "vitest";
import { scoreFingerprint } from "../fingerprint";
import { KNOWN_REASON_CODES, duplicatePhotoId, parseReasons, reasonLabel, unionReasons } from "../visit-labels";

describe("reasonLabel", () => {
  it("has a non-code label for every known code", () => {
    for (const code of KNOWN_REASON_CODES) {
      const label = reasonLabel(code);
      expect(label).not.toBe("");
      expect(label).not.toContain("_");
    }
  });
  it("covers every code the checkin verdict and fingerprint emit", () => {
    for (const c of [
      "qr_invalid", "qr_wrong_site", "outside_radius", "poor_accuracy", "fingerprint", "no_gps",
      "identical_samples", "identical_accuracy", "round_accuracy", "implausible_accuracy",
      "no_altitude_speed_heading", "no_motion", "repeat_of_previous_fix", "clock_skew",
      "qr_not_in_photo", "qr_photo_wrong_site",
    ]) {
      expect(KNOWN_REASON_CODES).toContain(c);
    }
    const sample = { lat: 1, lng: 1, accuracy: 1, altitude: null, speed: null, heading: null, timestamp: 0 };
    const { reasons } = scoreFingerprint({
      samples: [sample, sample],
      motionVariance: 0,
      previousPointsAtSite: [{ lat: 1, lng: 1 }],
      clientTimeMs: 0,
      serverTimeMs: 10 * 60_000,
    });
    for (const r of reasons) expect(KNOWN_REASON_CODES).toContain(r);
  });
  it("labels duplicate_photo:<id> and extracts the id", () => {
    expect(reasonLabel("duplicate_photo:abc")).toBe("Duplicate of an earlier photo");
    expect(duplicatePhotoId("duplicate_photo:abc")).toBe("abc");
    expect(duplicatePhotoId("outside_radius")).toBeNull();
  });
  it("falls back to a readable string for unknown codes", () => {
    expect(reasonLabel("some_new_code")).toBe("Some new code");
    expect(reasonLabel("")).toBe("Unknown reason");
  });
});

describe("reason helpers", () => {
  it("parseReasons tolerates bad input", () => {
    expect(parseReasons('["a","b"]')).toEqual(["a", "b"]);
    expect(parseReasons("not json")).toEqual([]);
    expect(parseReasons('{"a":1}')).toEqual([]);
    expect(parseReasons('[1,"x"]')).toEqual(["x"]);
    expect(parseReasons(null)).toEqual([]);
  });
  it("unionReasons dedupes in order", () => {
    expect(unionReasons(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
  });
});
