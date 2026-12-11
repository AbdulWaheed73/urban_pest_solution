import { describe, expect, it } from "vitest";
import { hashPassword, needsRehash, verifyPassword } from "../password";

const PEPPER = "unit-test-pepper-0123456789abcdef";
const OTHER_PEPPER = "a-different-pepper-fedcba9876543210";

describe("password (peppered PBKDF2)", () => {
  it("hashes and verifies, with a random salt each time", async () => {
    const h = await hashPassword("correct horse", PEPPER);
    expect(h.startsWith("pbkdf2p$100000$")).toBe(true);
    expect(await verifyPassword("correct horse", h, PEPPER)).toBe(true);
    expect(await verifyPassword("wrong", h, PEPPER)).toBe(false);
    expect(await hashPassword("correct horse", PEPPER)).not.toBe(h);
  });

  it("a leaked hash is useless without the pepper", async () => {
    const h = await hashPassword("correct horse", PEPPER);
    expect(await verifyPassword("correct horse", h, OTHER_PEPPER)).toBe(false);
  });

  it("rejects malformed and foreign formats", async () => {
    expect(await verifyPassword("x", "nonsense", PEPPER)).toBe(false);
    expect(await verifyPassword("x", "bcrypt$1$a$b", PEPPER)).toBe(false);
  });

  it("refuses an unset or short pepper", async () => {
    await expect(hashPassword("pw", "")).rejects.toThrow(/PASSWORD_PEPPER/);
    await expect(verifyPassword("pw", "pbkdf2p$1$a$b", "short")).rejects.toThrow(/PASSWORD_PEPPER/);
  });

  it("still verifies legacy unpeppered hashes and flags them for rehash", async () => {
    // Legacy format: PBKDF2 directly over the password (how hashes were stored before the pepper).
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("pw"), "PBKDF2", false, [
      "deriveBits",
    ]);
    const bits = new Uint8Array(
      await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256),
    );
    const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
    const legacy = `pbkdf2$100000$${b64(salt)}$${b64(bits)}`;
    expect(await verifyPassword("pw", legacy, PEPPER)).toBe(true);
    expect(await verifyPassword("nope", legacy, PEPPER)).toBe(false);
    expect(needsRehash(legacy)).toBe(true);
  });

  it("needsRehash", async () => {
    const h = await hashPassword("pw", PEPPER);
    expect(needsRehash(h)).toBe(false);
    expect(needsRehash(h, 200000)).toBe(true);
    expect(needsRehash("garbage")).toBe(true);
  });

  it("does not verify a hash whose iteration count was tampered down", async () => {
    const h = await hashPassword("pw", PEPPER);
    const [, , salt, hash] = h.split("$");
    expect(await verifyPassword("pw", `pbkdf2p$1000$${salt}$${hash}`, PEPPER)).toBe(false);
  });
});
