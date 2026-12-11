import { bytesToHex, constantTimeEqual, hexToBytes } from "./tokens";

export interface QrParams {
  siteId: string;
  version: number;
  secretHex: string;
}

export type QrVerifyResult =
  | { ok: true }
  | { ok: false; reason: "malformed" | "wrong_site" | "stale_version" | "bad_signature" };

async function mac16(siteId: string, version: number, secretHex: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    hexToBytes(secretHex),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`UPS1.${siteId}.${version}`),
  );
  return bytesToHex(new Uint8Array(sig)).slice(0, 16);
}

export async function encodeQrPayload({ siteId, version, secretHex }: QrParams): Promise<string> {
  return `UPS1.${siteId}.${version}.${await mac16(siteId, version, secretHex)}`;
}

const QR_RE = /^UPS1\.([A-Za-z0-9_-]+)\.(\d{1,9})\.([0-9a-f]{16})$/;

export function parseQrPayload(
  text: string,
): { siteId: string; version: number; mac: string } | null {
  const m = QR_RE.exec(text);
  if (!m) return null;
  return { siteId: m[1], version: Number(m[2]), mac: m[3] };
}

export async function verifyQrPayload(text: string, expected: QrParams): Promise<QrVerifyResult> {
  const parsed = parseQrPayload(text);
  if (!parsed) return { ok: false, reason: "malformed" };
  if (parsed.siteId !== expected.siteId) return { ok: false, reason: "wrong_site" };
  if (parsed.version !== expected.version) return { ok: false, reason: "stale_version" };
  const want = await mac16(expected.siteId, expected.version, expected.secretHex);
  if (!constantTimeEqual(parsed.mac, want)) return { ok: false, reason: "bad_signature" };
  return { ok: true };
}
