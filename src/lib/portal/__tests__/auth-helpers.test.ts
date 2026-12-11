import { describe, expect, it } from "vitest";
import {
  decideProxy,
  deviceCookieOptions,
  RATE_LIMIT_MAX_PER_EMAIL,
  RATE_LIMIT_MAX_PER_IP,
  isRateLimited,
  roleCookieOptions,
  roleHome,
  safeNextPath,
  sessionCookieOptions,
  sessionMaxAgeSeconds,
  shouldSlideSession,
} from "../auth-helpers";

const DAY = 86_400;

describe("roleHome", () => {
  it("maps roles to home routes", () => {
    expect(roleHome("admin")).toBe("/admin");
    expect(roleHome("client")).toBe("/client");
    expect(roleHome("employee")).toBe("/me");
  });
});

describe("safeNextPath", () => {
  it("accepts same-origin paths", () => {
    expect(safeNextPath("/admin/clients")).toBe("/admin/clients");
    expect(safeNextPath("/admin?x=1")).toBe("/admin?x=1");
  });
  it("rejects open redirects and junk", () => {
    expect(safeNextPath("//evil.com")).toBeNull();
    expect(safeNextPath("/\\evil.com")).toBeNull();
    expect(safeNextPath("http://x")).toBeNull();
    expect(safeNextPath("javascript:alert(1)")).toBeNull();
    expect(safeNextPath("admin")).toBeNull();
    expect(safeNextPath("")).toBeNull();
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath("/a\r\nSet-Cookie: x=1")).toBeNull();
  });
});

describe("sessionMaxAgeSeconds", () => {
  it("is 7 days for admin/client and 30 for employee", () => {
    expect(sessionMaxAgeSeconds("admin")).toBe(7 * DAY);
    expect(sessionMaxAgeSeconds("client")).toBe(7 * DAY);
    expect(sessionMaxAgeSeconds("employee")).toBe(30 * DAY);
  });
});

describe("shouldSlideSession", () => {
  const now = 1_000_000_000_000;
  it("does not slide within 24h", () => {
    expect(shouldSlideSession(now - 1000, now)).toBe(false);
    expect(shouldSlideSession(now - DAY * 1000, now)).toBe(false);
  });
  it("slides after 24h", () => {
    expect(shouldSlideSession(now - DAY * 1000 - 1, now)).toBe(true);
  });
});

describe("isRateLimited", () => {
  it("uses separate ceilings for email (10) and ip (50)", () => {
    expect(RATE_LIMIT_MAX_PER_EMAIL).toBe(10);
    expect(RATE_LIMIT_MAX_PER_IP).toBe(50);
    expect(isRateLimited(9, RATE_LIMIT_MAX_PER_EMAIL)).toBe(false);
    expect(isRateLimited(10, RATE_LIMIT_MAX_PER_EMAIL)).toBe(true);
    expect(isRateLimited(10, RATE_LIMIT_MAX_PER_IP)).toBe(false);
    expect(isRateLimited(49, RATE_LIMIT_MAX_PER_IP)).toBe(false);
    expect(isRateLimited(50, RATE_LIMIT_MAX_PER_IP)).toBe(true);
  });
});

describe("cookie options", () => {
  it("session cookie is httpOnly, lax, role-scoped lifetime", () => {
    const o = sessionCookieOptions("employee", true);
    expect(o).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 30 * DAY });
    expect(sessionCookieOptions("admin", false).secure).toBe(false);
  });
  it("role cookie is readable by JS with the same lifetime", () => {
    const o = roleCookieOptions("admin", true);
    expect(o.httpOnly).toBe(false);
    expect(o.maxAge).toBe(7 * DAY);
  });
  it("device cookie lasts 400 days", () => {
    const o = deviceCookieOptions(true);
    expect(o.httpOnly).toBe(true);
    expect(o.maxAge).toBe(400 * DAY);
  });
});

describe("decideProxy", () => {
  const base = { search: "", hasSession: true };
  it("redirects anonymous protected requests to login with next", () => {
    expect(decideProxy({ pathname: "/admin", search: "", hasSession: false, role: undefined })).toEqual({
      action: "redirect",
      to: "/login?next=%2Fadmin",
    });
  });
  it("never redirects on role/path mismatch (requireUser is the authority)", () => {
    expect(decideProxy({ ...base, pathname: "/admin/clients", role: "client" })).toEqual({ action: "next" });
    expect(decideProxy({ ...base, pathname: "/me", role: "admin" })).toEqual({ action: "next" });
  });
  it("allows matching role", () => {
    expect(decideProxy({ ...base, pathname: "/me/history", role: "employee" })).toEqual({ action: "next" });
  });
  it("redirects signed-in users away from /login unless expired=1", () => {
    expect(decideProxy({ ...base, pathname: "/login", role: "admin" })).toEqual({ action: "redirect", to: "/admin" });
    expect(decideProxy({ ...base, pathname: "/login", search: "?expired=1", role: "admin" })).toEqual({ action: "next" });
    expect(decideProxy({ pathname: "/login", search: "", hasSession: false, role: undefined })).toEqual({ action: "next" });
  });
  it("lets the manifest through without cookies", () => {
    expect(decideProxy({ pathname: "/me/manifest.webmanifest", search: "", hasSession: false, role: undefined })).toEqual({ action: "next" });
  });
});
