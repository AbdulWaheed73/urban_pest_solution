import { constantTimeEqual } from "./tokens";

/**
 * Password hashing: PBKDF2-SHA256 over a *peppered* password.
 *
 * The pepper is a server secret (`PASSWORD_PEPPER`, kept in Worker secrets,
 * never in the database). Before PBKDF2 the password is run through
 * HMAC-SHA256 keyed with the pepper, so a leaked `users` table alone cannot be
 * cracked offline: every guess also needs the secret.
 *
 * Stored formats:
 *   pbkdf2p$<iterations>$<saltB64>$<hashB64>   peppered (current)
 *   pbkdf2$<iterations>$<saltB64>$<hashB64>    legacy, unpeppered (verify-only;
 *                                              `needsRehash` upgrades it on login)
 */
const DEFAULT_ITERATIONS = 100_000;
const PEPPERED_PREFIX = "pbkdf2p";
const LEGACY_PREFIX = "pbkdf2";

function b64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function unb64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pepperise(plain: string, pepper: string): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(plain));
  return new Uint8Array(mac);
}

async function derive(
  material: Uint8Array<ArrayBuffer>,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", material, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

function assertPepper(pepper: string): void {
  if (typeof pepper !== "string" || pepper.length < 16) {
    throw new Error("PASSWORD_PEPPER must be set to a secret of at least 16 characters");
  }
}

export async function hashPassword(plain: string, pepper: string): Promise<string> {
  assertPepper(pepper);
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const hash = await derive(await pepperise(plain, pepper), salt, DEFAULT_ITERATIONS);
  return `${PEPPERED_PREFIX}$${DEFAULT_ITERATIONS}$${b64(salt)}$${b64(hash)}`;
}

function parseStored(
  stored: string,
): { peppered: boolean; iterations: number; salt: string; hash: string } | null {
  const parts = stored.split("$");
  if (parts.length !== 4) return null;
  if (parts[0] !== PEPPERED_PREFIX && parts[0] !== LEGACY_PREFIX) return null;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1) return null;
  return { peppered: parts[0] === PEPPERED_PREFIX, iterations, salt: parts[2], hash: parts[3] };
}

export async function verifyPassword(plain: string, stored: string, pepper: string): Promise<boolean> {
  assertPepper(pepper);
  const p = parseStored(stored);
  if (!p) return false;
  try {
    const material = p.peppered
      ? await pepperise(plain, pepper)
      : new Uint8Array(new TextEncoder().encode(plain)) as Uint8Array<ArrayBuffer>;
    const got = await derive(material, unb64(p.salt), p.iterations);
    return constantTimeEqual(b64(got), p.hash);
  } catch {
    return false;
  }
}

/** True for legacy unpeppered hashes, lower iteration counts, or garbage: rehash on next login. */
export function needsRehash(stored: string, targetIterations = DEFAULT_ITERATIONS): boolean {
  const p = parseStored(stored);
  return !p || !p.peppered || p.iterations < targetIterations;
}
