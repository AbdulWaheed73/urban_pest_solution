import type { UserRole } from "./schema/auth";

/** Pure helpers shared by auth.ts, actions, and proxy.ts. No server-only imports. */

export const SESSION_COOKIE = "ups_session";
export const ROLE_COOKIE = "ups_role";
export const DEVICE_COOKIE = "ups_device";

const DAY_S = 24 * 60 * 60;
const DAY_MS = DAY_S * 1000;

export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RATE_LIMIT_MAX_PER_EMAIL = 10;
export const RATE_LIMIT_MAX_PER_IP = 50;
export const PORTAL_PATH_HEADER = "x-portal-path";
export const SLIDE_AFTER_MS = DAY_MS;
export const DEVICE_COOKIE_MAX_AGE_S = 400 * DAY_S;

export type RoleHome = "/admin" | "/client" | "/me";

export function roleHome(role: UserRole): RoleHome {
  switch (role) {
    case "admin":
      return "/admin";
    case "client":
      return "/client";
    case "employee":
      return "/me";
  }
}

export function isUserRole(value: string | undefined): value is UserRole {
  return value === "admin" || value === "client" || value === "employee";
}

/** Only same-origin absolute paths. Rejects "//evil", "/\evil", "http://x". */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || typeof next !== "string") return null;
  if (!next.startsWith("/")) return null;
  if (next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\r\n]/.test(next)) return null;
  return next;
}

export function sessionMaxAgeSeconds(role: UserRole): number {
  return role === "employee" ? 30 * DAY_S : 7 * DAY_S;
}

/** One session write per day: slide only when last_seen_at is older than 24h. */
export function shouldSlideSession(lastSeenAt: number, now: number): boolean {
  return now - lastSeenAt > SLIDE_AFTER_MS;
}

export function isRateLimited(attemptCount: number, limit: number): boolean {
  return attemptCount >= limit;
}

export type CookieOptions = {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
};

export function sessionCookieOptions(role: UserRole, isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: sessionMaxAgeSeconds(role),
  };
}

/** Readable by proxy/JS; carries no authority. */
export function roleCookieOptions(role: UserRole, isProduction: boolean): CookieOptions {
  return { ...sessionCookieOptions(role, isProduction), httpOnly: false };
}

export function deviceCookieOptions(isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: DEVICE_COOKIE_MAX_AGE_S,
  };
}

const MANIFEST_PATH = "/me/manifest.webmanifest";

export type ProxyDecision =
  | { action: "next" }
  | { action: "redirect"; to: string };

/**
 * Optimistic gate used by proxy.ts. Cookie presence only, never authoritative.
 * `search` includes the leading "?" or is empty.
 */
export function decideProxy(input: {
  pathname: string;
  search: string;
  hasSession: boolean;
  role: string | undefined;
}): ProxyDecision {
  const { pathname, search, hasSession } = input;
  const role = isUserRole(input.role) ? input.role : undefined;

  if (pathname === MANIFEST_PATH) return { action: "next" };

  if (pathname === "/login") {
    // `expired=1` is set by requireUser when the cookie exists but the session
    // does not; letting it through breaks the redirect loop.
    if (new URLSearchParams(search).get("expired") === "1") return { action: "next" };
    if (hasSession && role) return { action: "redirect", to: roleHome(role) };
    return { action: "next" };
  }

  if (!hasSession) {
    return { action: "redirect", to: `/login?next=${encodeURIComponent(pathname + search)}` };
  }

  // Role/path mismatch is NOT handled here: the ups_role cookie is only a hint
  // and can disagree with the DB. requireUser() is the single authority, so a
  // bounce here could loop against it.
  return { action: "next" };
}
