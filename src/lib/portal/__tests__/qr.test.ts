import { describe, expect, it } from "vitest";
import { encodeQrPayload, parseQrPayload, verifyQrPayload } from "../qr";

const secretHex = "ab".repeat(32);
const siteId = "3f2b8c1e-1111-4222-8333-444455556666";

describe("qr", () => {
  it("round-trips", async () => {
    const p = await encodeQrPayload({ siteId, version: 3, secretHex });
    expect(p).toMatch(/^UPS1\.[\w-]+\.3\.[0-9a-f]{16}$/);
    expect(parseQrPayload(p)).toMatchObject({ siteId, version: 3 });
    expect(await verifyQrPayload(p, { siteId, version: 3, secretHex })).toEqual({ ok: true });
  });
  it("malformed", async () => {
    for (const t of ["", "hello", "UPS2.a.1.0123456789abcdef", `UPS1.${siteId}.1.XYZ`]) {
      expect(parseQrPayload(t)).toBeNull();
      expect(await verifyQrPayload(t, { siteId, version: 1, secretHex })).toEqual({ ok: false, reason: "malformed" });
    }
  });
  it("wrong site", async () => {
    const p = await encodeQrPayload({ siteId: "other", version: 1, secretHex });
    expect(await verifyQrPayload(p, { siteId, version: 1, secretHex })).toEqual({ ok: false, reason: "wrong_site" });
  });
  it("stale version", async () => {
    const p = await encodeQrPayload({ siteId, version: 1, secretHex });
    expect(await verifyQrPayload(p, { siteId, version: 2, secretHex })).toEqual({ ok: false, reason: "stale_version" });
  });
  it("bad signature", async () => {
    const p = await encodeQrPayload({ siteId, version: 1, secretHex });
    expect(await verifyQrPayload(p, { siteId, version: 1, secretHex: "cd".repeat(32) })).toEqual({ ok: false, reason: "bad_signature" });
  });
});
