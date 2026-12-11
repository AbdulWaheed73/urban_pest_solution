import { z } from "zod";
import { bytesToHex, constantTimeEqual, randomToken, toBase64Url } from "./tokens";
import type { Verification } from "./schema/visits";

/** Pure check-in helpers (SPEC section 5.2 step 4). No server-only imports. */

export const MAX_BODY_BYTES = 4_500_000;
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const MAX_PHOTO_PIXELS = 4_000_000;
export const POOR_ACCURACY_M = 100;
export const FINGERPRINT_FLAG_SCORE = 60;
export const MIN_GPS_SAMPLES = 3;
export const CHALLENGE_TTL_MS = 120_000;
export const MAX_NONCE_LENGTH = 700;

/** Fewer than 3 samples is not a usable fix: treated as "no GPS" (flagged, never the gate). */
export function usableSamples<T>(samples: T[]): T[] {
  return samples.length >= MIN_GPS_SAMPLES ? samples : [];
}

// ---------------------------------------------------------------------------
// JPEG header parsing
// ---------------------------------------------------------------------------

const SOF_MARKERS = new Set([0xc0, 0xc1, 0xc2]);

/** Walks JPEG markers to the first SOF0/1/2 frame header. Null for non-JPEG or truncated input. */
export function parseJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    // Skip fill bytes (0xFF padding before a marker).
    while (i < bytes.length && bytes[i] === 0xff) i++;
    if (i >= bytes.length) return null;
    const marker = bytes[i];
    i++;
    // Standalone markers carry no length: TEM, RSTn, SOI, EOI.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      if (marker === 0xd9) return null;
      continue;
    }
    if (i + 2 > bytes.length) return null;
    const len = (bytes[i] << 8) | bytes[i + 1];
    if (len < 2) return null;
    if (SOF_MARKERS.has(marker)) {
      if (i + 7 > bytes.length) return null;
      const height = (bytes[i + 3] << 8) | bytes[i + 4];
      const width = (bytes[i + 5] << 8) | bytes[i + 6];
      if (width === 0 || height === 0) return null;
      return { width, height };
    }
    // Start of scan before any SOF means a malformed file.
    if (marker === 0xda) return null;
    i += len;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Verdict
// ---------------------------------------------------------------------------

export type VerdictReason =
  | "qr_invalid"
  | "qr_wrong_site"
  | "outside_radius"
  | "poor_accuracy"
  | "fingerprint"
  | "no_gps";

export interface VerdictInput {
  qrOk: boolean;
  qrSiteMatches: boolean;
  distanceM: number | null;
  accuracyM: number | null;
  radiusM: number;
  fingerprintScore: number;
  hasGps: boolean;
}

export function decideVerdict(input: VerdictInput): { verdict: Verification; reasons: VerdictReason[] } {
  const reasons: VerdictReason[] = [];
  if (!input.qrSiteMatches) reasons.push("qr_wrong_site");
  else if (!input.qrOk) reasons.push("qr_invalid");
  if (reasons.length > 0) return { verdict: "rejected", reasons };

  if (!input.hasGps || input.distanceM === null || input.accuracyM === null) {
    reasons.push("no_gps");
  } else {
    if (input.distanceM > input.radiusM + input.accuracyM) reasons.push("outside_radius");
    if (input.accuracyM > POOR_ACCURACY_M) reasons.push("poor_accuracy");
  }
  if (input.fingerprintScore >= FINGERPRINT_FLAG_SCORE) reasons.push("fingerprint");
  return { verdict: reasons.length > 0 ? "flagged" : "verified", reasons };
}

const SEVERITY: Record<Verification, number> = { verified: 0, flagged: 1, rejected: 2 };

export function worstVerification(a: Verification, b: Verification): Verification {
  return SEVERITY[a] >= SEVERITY[b] ? a : b;
}

/**
 * Final visit verification on check-out: worst of the live visit value (an admin or the queue
 * consumer may have downgraded it while open), the check-in verdict and the check-out verdict.
 * Never upgrades.
 */
export function finalVerification(current: Verification, inVerdict: Verification, outVerdict: Verification): Verification {
  return worstVerification(worstVerification(current, inVerdict), outVerdict);
}

/** Whole minutes between two instants, rounded, never negative. */
export function durationMinutes(inMs: number, outMs: number): number {
  return Math.max(0, Math.round((outMs - inMs) / 60000));
}

// ---------------------------------------------------------------------------
// Photo record HMAC + R2 key
// ---------------------------------------------------------------------------

export function buildPhotoRecordHmacMessage(r: {
  photoId: string;
  sha256: string;
  employeeId: string;
  takenAt: number;
}): string {
  return JSON.stringify({ photoId: r.photoId, sha256: r.sha256, employeeId: r.employeeId, takenAt: r.takenAt });
}

/** HMAC-SHA256 hex; `secret` is a plain string encoded as UTF-8. */
export async function signPhotoRecord(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return bytesToHex(new Uint8Array(sig));
}

export async function sha256Bytes(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
}

const PK_YM = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit" });

export function photoR2Key(employeeId: string, takenAtMs: number, photoId: string): string {
  const parts = PK_YM.formatToParts(new Date(takenAtMs));
  const yyyy = parts.find((p) => p.type === "year")?.value ?? "0000";
  const mm = parts.find((p) => p.type === "month")?.value ?? "00";
  return `photos/${employeeId}/${yyyy}/${mm}/${photoId}.jpg`;
}

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

export const sampleSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100000),
  altitude: z.number().nullable(),
  speed: z.number().nullable(),
  heading: z.number().nullable(),
  timestamp: z.number(),
});
export type Sample = z.infer<typeof sampleSchema>;

export const samplesSchema = z.array(sampleSchema).max(10);

const numberString = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n)) {
      ctx.addIssue({ code: "custom", message: "Expected a number" });
      return z.NEVER;
    }
    return n;
  });

export const submitFieldsSchema = z.object({
  nonce: z.string().min(8).max(MAX_NONCE_LENGTH),
  samples: z.string().max(20000).transform((raw, ctx) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      ctx.addIssue({ code: "custom", message: "samples must be JSON" });
      return z.NEVER;
    }
    const r = samplesSchema.safeParse(parsed);
    if (!r.success) {
      ctx.addIssue({ code: "custom", message: "Invalid samples" });
      return z.NEVER;
    }
    return r.data;
  }),
  qrPayload: z.string().max(256),
  clientTime: numberString,
  motionVariance: numberString,
});
export type SubmitFields = z.infer<typeof submitFieldsSchema>;

export const challengeBodySchema = z.object({
  assignmentId: z.string().uuid(),
  type: z.enum(["in", "out"]),
});

export interface ChallengeRecord {
  employeeId: string;
  assignmentId: string;
  siteId: string;
  type: "in" | "out";
  deviceHash: string;
  issuedAt: number;
}

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// ---------------------------------------------------------------------------
// Self-authenticating challenge token
// ---------------------------------------------------------------------------

async function hmac16(secret: string, message: string): Promise<string> {
  return (await signPhotoRecord(secret, message)).slice(0, 16);
}

const b64urlJson = (v: unknown) => toBase64Url(new TextEncoder().encode(JSON.stringify(v)));

function fromB64Url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

/** `<24 random bytes b64url>.<b64url(JSON record)>.<hmac16 hex>`; KV is only an early-reject cache. */
export async function signChallenge(secret: string, record: ChallengeRecord): Promise<string> {
  const body = `${randomToken(24)}.${b64urlJson(record)}`;
  return `${body}.${await hmac16(secret, body)}`;
}

/** Verifies the signature and the 120 s age from the token alone. Null when invalid or expired. */
export async function verifyChallenge(secret: string, token: string, now: number): Promise<ChallengeRecord | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [rand, payload, sig] = parts;
  if (!rand || !payload || !/^[0-9a-f]{16}$/.test(sig)) return null;
  if (!constantTimeEqual(sig, await hmac16(secret, `${rand}.${payload}`))) return null;
  let rec: ChallengeRecord;
  try {
    rec = JSON.parse(new TextDecoder().decode(fromB64Url(payload))) as ChallengeRecord;
  } catch {
    return null;
  }
  if (typeof rec.issuedAt !== "number" || now - rec.issuedAt > CHALLENGE_TTL_MS || rec.issuedAt - now > 30_000) return null;
  if (rec.type !== "in" && rec.type !== "out") return null;
  return rec;
}

// ---------------------------------------------------------------------------
// Bounded multipart reading
// ---------------------------------------------------------------------------

export class BodyTooLargeError extends Error {
  constructor() {
    super("Request body too large");
    this.name = "BodyTooLargeError";
  }
}

/** Reads the body through a counting stream that errors past `max` bytes, then parses it as form data. */
export async function readLimitedFormData(request: Request, max: number): Promise<FormData> {
  if (!request.body) throw new Error("empty body");
  let seen = 0;
  let exceeded = false;
  const limited = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        seen += chunk.byteLength;
        if (seen > max) {
          exceeded = true;
          controller.error(new BodyTooLargeError());
          return;
        }
        controller.enqueue(chunk);
      },
    }),
  );
  try {
    return await new Response(limited, {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch (err) {
    if (exceeded || err instanceof BodyTooLargeError) throw new BodyTooLargeError();
    throw err;
  }
}
