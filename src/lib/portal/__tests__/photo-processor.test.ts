import { describe, expect, it } from "vitest";
import { decideDowngrade } from "../photo-processor";

const OK = "UPS1.site-a.1.0123456789abcdef";
const OTHER = "UPS1.site-b.1.0123456789abcdef";

describe("decideDowngrade", () => {
  it("verified + matching QR + no dup stays verified", () => {
    expect(decideDowngrade({ currentVerdict: "verified", qrText: OK, expectedSiteId: "site-a", duplicateOf: null }))
      .toEqual({ reasons: [], newVerdict: "verified" });
  });
  it("verified + no QR -> flagged", () => {
    expect(decideDowngrade({ currentVerdict: "verified", qrText: null, expectedSiteId: "site-a", duplicateOf: null }))
      .toEqual({ reasons: ["qr_not_in_photo"], newVerdict: "flagged" });
  });
  it("wrong-site QR -> flagged", () => {
    const r = decideDowngrade({ currentVerdict: "verified", qrText: OTHER, expectedSiteId: "site-a", duplicateOf: null });
    expect(r).toEqual({ reasons: ["qr_photo_wrong_site"], newVerdict: "flagged" });
  });
  it("duplicate -> flagged with id", () => {
    const r = decideDowngrade({ currentVerdict: "verified", qrText: OK, expectedSiteId: "site-a", duplicateOf: "p1" });
    expect(r).toEqual({ reasons: ["duplicate_photo:p1"], newVerdict: "flagged" });
  });
  it("already flagged stays flagged, reasons still reported", () => {
    const r = decideDowngrade({ currentVerdict: "flagged", qrText: null, expectedSiteId: "site-a", duplicateOf: null });
    expect(r.newVerdict).toBe("flagged");
    expect(r.reasons).toEqual(["qr_not_in_photo"]);
  });
  it("rejected never changes", () => {
    const r = decideDowngrade({ currentVerdict: "rejected", qrText: null, expectedSiteId: "site-a", duplicateOf: "p9" });
    expect(r.newVerdict).toBe("rejected");
  });
  it("undecodable-as-UPS1 text is not treated as wrong site", () => {
    const r = decideDowngrade({ currentVerdict: "verified", qrText: "hello", expectedSiteId: "site-a", duplicateOf: null });
    expect(r).toEqual({ reasons: [], newVerdict: "verified" });
  });
});
