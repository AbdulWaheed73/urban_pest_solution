import { describe, expect, it } from "vitest";
import {
  buildSubmitForm,
  chooseCaptureSize,
  friendlyCheckError,
  friendlyReason,
  isLikelyIosSafari,
  motionVarianceFrom,
  summariseSamples,
} from "../checkin-client";
import { submitFieldsSchema } from "../checkin";

const sample = (accuracy: number) => ({
  lat: 24.8, lng: 67, accuracy, altitude: null, speed: null, heading: null, timestamp: 1,
});

describe("summariseSamples", () => {
  it("handles empty", () => {
    expect(summariseSamples([])).toEqual({ count: 0, bestAccuracy: null, medianAccuracy: null });
  });
  it("computes best and median", () => {
    expect(summariseSamples([sample(30), sample(10), sample(20)])).toEqual({ count: 3, bestAccuracy: 10, medianAccuracy: 20 });
    expect(summariseSamples([sample(10), sample(20)]).medianAccuracy).toBe(15);
  });
});

describe("motionVarianceFrom", () => {
  it("is null with < 5 readings", () => {
    expect(motionVarianceFrom([1, 2, 3, 4])).toBeNull();
  });
  it("is 0 for constant readings and positive otherwise", () => {
    expect(motionVarianceFrom([9.8, 9.8, 9.8, 9.8, 9.8])).toBe(0);
    expect(motionVarianceFrom([1, 2, 3, 4, 5])).toBe(2);
  });
});

describe("isLikelyIosSafari", () => {
  const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
  it("detects iOS Safari", () => expect(isLikelyIosSafari(safari)).toBe(true));
  it("rejects Chrome on iOS", () => expect(isLikelyIosSafari(safari.replace("Version/17.0", "CriOS/120") )).toBe(false));
  it("rejects Android Chrome", () =>
    expect(isLikelyIosSafari("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36")).toBe(false));
  it("detects iPadOS desktop mode", () =>
    expect(isLikelyIosSafari("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17 Safari/605.1.15", 5)).toBe(true));
});

describe("chooseCaptureSize", () => {
  it("downscales landscape and portrait", () => {
    expect(chooseCaptureSize(1920, 1080)).toEqual({ width: 1600, height: 900 });
    expect(chooseCaptureSize(1080, 1920)).toEqual({ width: 900, height: 1600 });
  });
  it("never upscales", () => expect(chooseCaptureSize(640, 480)).toEqual({ width: 640, height: 480 }));
  it("guards zero", () => expect(chooseCaptureSize(0, 0)).toEqual({ width: 0, height: 0 }));
});

describe("buildSubmitForm", () => {
  it("produces fields the server schema accepts", () => {
    const blob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" });
    const fd = buildSubmitForm({
      nonce: "abcdefghijkl", samples: [sample(5), sample(6), sample(7)], qrPayload: "UPS1.x.1.abcd",
      clientTime: 1700000000000, motionVariance: null, blob,
    });
    expect(fd.get("photo")).toBeInstanceOf(File);
    const parsed = submitFieldsSchema.safeParse({
      nonce: fd.get("nonce"), samples: fd.get("samples"), qrPayload: fd.get("qrPayload"),
      clientTime: fd.get("clientTime") ?? "", motionVariance: fd.get("motionVariance") ?? "",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.samples).toHaveLength(3);
      expect(parsed.data.motionVariance).toBeNull();
      expect(parsed.data.clientTime).toBe(1700000000000);
    }
  });
  it("sends motion variance when present", () => {
    const fd = buildSubmitForm({
      nonce: "abcdefghijkl", samples: [], qrPayload: "", clientTime: 1, motionVariance: 0.25, blob: new Blob(["x"]),
    });
    expect(fd.get("motionVariance")).toBe("0.25");
  });
});

describe("friendlyCheckError", () => {
  it("maps known codes and passes through others", () => {
    expect(friendlyCheckError("visit_already_open", "x")).toBe("You're already checked in here");
    expect(friendlyCheckError("DEVICE_MISMATCH", "Server copy")).toBe("Server copy");
  });
});

describe("friendlyReason", () => {
  it("is friendly for known codes and falls back to the admin label", () => {
    expect(friendlyReason("outside_radius")).toBe("You seem to be outside the site area");
    expect(friendlyReason("clock_skew")).toBe("Phone clock out of sync");
  });
});
