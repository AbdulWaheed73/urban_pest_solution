import { describe, expect, it } from "vitest";
import { getSiteQrPayload } from "../data/sites";
import type { Db } from "../db";
import { verifyQrPayload } from "../qr";

const siteId = "3f2b8c1e-1111-4222-8333-444455556666";
const secretHex = "ab".repeat(32);

/** Minimal stand-in for the drizzle select chain used by getSiteQrPayload. */
function fakeDb(row: { qrSecret: string; qrVersion: number } | null): Db {
  const chain = {
    from: () => chain,
    where: () => chain,
    limit: async () => (row ? [row] : []),
  };
  return { select: () => chain } as unknown as Db;
}

describe("getSiteQrPayload", () => {
  it("returns null for a missing site", async () => {
    expect(await getSiteQrPayload(siteId, fakeDb(null))).toBeNull();
  });

  it("produces a payload that verifies for the current version", async () => {
    const payload = await getSiteQrPayload(siteId, fakeDb({ qrSecret: secretHex, qrVersion: 1 }));
    expect(payload).toMatch(new RegExp(`^UPS1\\.${siteId}\\.1\\.[0-9a-f]{16}$`));
    expect(await verifyQrPayload(payload!, { siteId, version: 1, secretHex })).toEqual({ ok: true });
  });

  it("stops verifying after a version bump, and the new payload verifies", async () => {
    const oldPayload = await getSiteQrPayload(siteId, fakeDb({ qrSecret: secretHex, qrVersion: 1 }));
    const newPayload = await getSiteQrPayload(siteId, fakeDb({ qrSecret: secretHex, qrVersion: 2 }));
    expect(newPayload).not.toBe(oldPayload);
    expect(await verifyQrPayload(oldPayload!, { siteId, version: 2, secretHex })).toEqual({
      ok: false,
      reason: "stale_version",
    });
    expect(await verifyQrPayload(newPayload!, { siteId, version: 2, secretHex })).toEqual({ ok: true });
  });

  it("does not verify against a different secret", async () => {
    const payload = await getSiteQrPayload(siteId, fakeDb({ qrSecret: secretHex, qrVersion: 1 }));
    expect(await verifyQrPayload(payload!, { siteId, version: 1, secretHex: "cd".repeat(32) })).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });
});
