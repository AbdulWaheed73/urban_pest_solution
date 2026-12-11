import { describe, expect, it } from "vitest";
import {
  buildPhotoRecordHmacMessage,
  decideVerdict,
  BodyTooLargeError,
  durationMinutes,
  finalVerification,
  readLimitedFormData,
  signChallenge,
  usableSamples,
  verifyChallenge,
  parseJpegDimensions,
  photoR2Key,
  sampleSchema,
  signPhotoRecord,
  submitFieldsSchema,
  worstVerification,
} from "../checkin";

/** SOI, an APP0 segment, then a SOF marker with the given dimensions. */
function jpegHeader(width: number, height: number, sof = 0xc0): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x04, 0x4a, 0x46, // APP0, length 4 (2 payload bytes)
    0xff, sof, 0x00, 0x11, 0x08,
    height >> 8, height & 0xff, width >> 8, width & 0xff,
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ]);
}

describe("parseJpegDimensions", () => {
  it("reads SOF0, SOF1 and SOF2", () => {
    expect(parseJpegDimensions(jpegHeader(1600, 1200))).toEqual({ width: 1600, height: 1200 });
    expect(parseJpegDimensions(jpegHeader(640, 480, 0xc1))).toEqual({ width: 640, height: 480 });
    expect(parseJpegDimensions(jpegHeader(300, 200, 0xc2))).toEqual({ width: 300, height: 200 });
  });
  it("rejects non-JPEG, truncated and DHT-only data", () => {
    expect(parseJpegDimensions(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(parseJpegDimensions(new Uint8Array([]))).toBeNull();
    expect(parseJpegDimensions(jpegHeader(10, 10).slice(0, 12))).toBeNull();
    // SOF3 (lossless) is not accepted.
    expect(parseJpegDimensions(jpegHeader(10, 10, 0xc3))).toBeNull();
  });
  it("rejects zero dimensions", () => {
    expect(parseJpegDimensions(jpegHeader(0, 10))).toBeNull();
  });
});

const base = { qrOk: true, qrSiteMatches: true, distanceM: 10, accuracyM: 15, radiusM: 50, fingerprintScore: 0, hasGps: true };

describe("decideVerdict", () => {
  it("verified when everything is fine", () => {
    expect(decideVerdict(base)).toEqual({ verdict: "verified", reasons: [] });
  });
  it("QR ok but 300 m away with 20 m accuracy and radius 50 flags outside_radius", () => {
    expect(decideVerdict({ ...base, distanceM: 300, accuracyM: 20 })).toEqual({
      verdict: "flagged",
      reasons: ["outside_radius"],
    });
  });
  it("boundary: distance equal to radius + accuracy is inside", () => {
    expect(decideVerdict({ ...base, distanceM: 70, accuracyM: 20 }).verdict).toBe("verified");
  });
  it("poor accuracy above 100 m flags", () => {
    expect(decideVerdict({ ...base, distanceM: 5, accuracyM: 150 })).toEqual({ verdict: "flagged", reasons: ["poor_accuracy"] });
  });
  it("fingerprint score of 60 flags, 59 does not", () => {
    expect(decideVerdict({ ...base, fingerprintScore: 60 })).toEqual({ verdict: "flagged", reasons: ["fingerprint"] });
    expect(decideVerdict({ ...base, fingerprintScore: 59 }).verdict).toBe("verified");
  });
  it("no GPS flags no_gps", () => {
    expect(decideVerdict({ ...base, hasGps: false, distanceM: null, accuracyM: null })).toEqual({
      verdict: "flagged",
      reasons: ["no_gps"],
    });
  });
  it("QR wrong site is rejected", () => {
    expect(decideVerdict({ ...base, qrOk: false, qrSiteMatches: false })).toEqual({
      verdict: "rejected",
      reasons: ["qr_wrong_site"],
    });
  });
  it("invalid QR is rejected and wins over flag reasons", () => {
    expect(decideVerdict({ ...base, qrOk: false, distanceM: 999, fingerprintScore: 90 })).toEqual({
      verdict: "rejected",
      reasons: ["qr_invalid"],
    });
  });
  it("collects several flag reasons", () => {
    const r = decideVerdict({ ...base, distanceM: 900, accuracyM: 150, fingerprintScore: 80 });
    expect(r.verdict).toBe("flagged");
    expect(r.reasons).toEqual(["outside_radius", "poor_accuracy", "fingerprint"]);
  });
});

describe("worstVerification", () => {
  it("orders rejected > flagged > verified", () => {
    expect(worstVerification("verified", "verified")).toBe("verified");
    expect(worstVerification("verified", "flagged")).toBe("flagged");
    expect(worstVerification("flagged", "verified")).toBe("flagged");
    expect(worstVerification("flagged", "rejected")).toBe("rejected");
    expect(worstVerification("rejected", "verified")).toBe("rejected");
  });
});

describe("durationMinutes", () => {
  it("rounds to whole minutes and never goes negative", () => {
    expect(durationMinutes(0, 89_999)).toBe(1);
    expect(durationMinutes(0, 90_000)).toBe(2);
    expect(durationMinutes(10_000, 0)).toBe(0);
  });
});

describe("photo record signing", () => {
  const rec = { photoId: "p1", sha256: "ab", employeeId: "e1", takenAt: 1700000000000 };
  it("builds a stable message and signs it with HMAC-SHA256 (known vector)", async () => {
    const msg = buildPhotoRecordHmacMessage(rec);
    expect(msg).toBe('{"photoId":"p1","sha256":"ab","employeeId":"e1","takenAt":1700000000000}');
    // RFC 4231 style check: HMAC("key", "The quick brown fox jumps over the lazy dog")
    expect(await signPhotoRecord("key", "The quick brown fox jumps over the lazy dog")).toBe(
      "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
    );
    const sig = await signPhotoRecord("secret", msg);
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
    expect(await signPhotoRecord("other", msg)).not.toBe(sig);
  });
});

describe("photoR2Key", () => {
  it("uses the Asia/Karachi year and month", () => {
    // 2026-11-30 20:00 UTC is already 2026-12-01 in Karachi.
    expect(photoR2Key("emp", Date.parse("2026-11-30T20:00:00Z"), "ph")).toBe("photos/emp/2026/12/ph.jpg");
    expect(photoR2Key("emp", Date.parse("2026-11-30T10:00:00Z"), "ph")).toBe("photos/emp/2026/11/ph.jpg");
  });
});

describe("schemas", () => {
  const sample = { lat: 31.5, lng: 74.3, accuracy: 9, altitude: null, speed: null, heading: null, timestamp: 1 };
  it("sampleSchema validates ranges", () => {
    expect(sampleSchema.safeParse(sample).success).toBe(true);
    expect(sampleSchema.safeParse({ ...sample, lat: 91 }).success).toBe(false);
  });
  it("submitFieldsSchema parses samples JSON, caps at 10, and treats empty numerics as null", () => {
    const ok = submitFieldsSchema.safeParse({
      nonce: "n".repeat(20),
      samples: JSON.stringify([sample]),
      qrPayload: "x",
      clientTime: "1700000000000",
      motionVariance: "",
    });
    expect(ok.success && ok.data.motionVariance).toBeNull();
    expect(ok.success && ok.data.clientTime).toBe(1700000000000);
    const tooMany = submitFieldsSchema.safeParse({
      nonce: "n".repeat(20),
      samples: JSON.stringify(Array.from({ length: 11 }, () => sample)),
      qrPayload: "x",
      clientTime: "",
      motionVariance: "0.5",
    });
    expect(tooMany.success).toBe(false);
    expect(submitFieldsSchema.safeParse({ nonce: "n".repeat(20), samples: "not json", qrPayload: "x", clientTime: "", motionVariance: "" }).success).toBe(false);
  });
});

describe("finalVerification", () => {
  it("rejected visit + clean out stays rejected; never upgrades", () => {
    expect(finalVerification("rejected", "verified", "verified")).toBe("rejected");
    expect(finalVerification("flagged", "verified", "verified")).toBe("flagged");
    expect(finalVerification("verified", "verified", "flagged")).toBe("flagged");
    expect(finalVerification("verified", "flagged", "verified")).toBe("flagged");
    expect(finalVerification("verified", "verified", "verified")).toBe("verified");
  });
});

describe("usableSamples", () => {
  it("fewer than 3 samples count as no GPS", () => {
    expect(usableSamples([1, 2])).toEqual([]);
    expect(usableSamples([1, 2, 3])).toEqual([1, 2, 3]);
  });
});

describe("challenge token", () => {
  const rec = { employeeId: "e", assignmentId: "a", siteId: "s", type: "in" as const, deviceHash: "d", issuedAt: 1_000_000 };
  it("round-trips, rejects tampering, wrong secret and expiry", async () => {
    const t = await signChallenge("sec", rec);
    expect(await verifyChallenge("sec", t, 1_000_000 + 119_000)).toEqual(rec);
    expect(await verifyChallenge("sec", t, 1_000_000 + 121_000)).toBeNull();
    expect(await verifyChallenge("other", t, 1_000_000)).toBeNull();
    const [r, p, m] = t.split(".");
    const forged = btoa(JSON.stringify({ ...rec, employeeId: "x" })).replace(/=+$/, "");
    expect(await verifyChallenge("sec", `${r}.${forged}.${m}`, 1_000_000)).toBeNull();
    expect(await verifyChallenge("sec", `${r}.${p}`, 1_000_000)).toBeNull();
    expect((await signChallenge("sec", rec)).length).toBeLessThan(700);
  });
});

describe("readLimitedFormData", () => {
  const mk = (size: number) => {
    const fd = new FormData();
    fd.set("a", "x".repeat(size));
    return new Request("http://x/", { method: "POST", body: fd });
  };
  it("parses a small body and aborts an oversized one", async () => {
    expect((await readLimitedFormData(mk(10), 10_000)).get("a")).toBe("x".repeat(10));
    await expect(readLimitedFormData(mk(50_000), 10_000)).rejects.toBeInstanceOf(BodyTooLargeError);
  });
});
