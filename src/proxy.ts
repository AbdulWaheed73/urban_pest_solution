import { NextResponse, type NextRequest } from "next/server";
import {
  PORTAL_PATH_HEADER,
  ROLE_COOKIE,
  SESSION_COOKIE,
  decideProxy,
  isUserRole,
  roleCookieOptions,
  sessionCookieOptions,
} from "@/lib/portal/auth-helpers";

/**
 * Optimistic cookie check only (no DB). Real authorization is `requireUser()`
 * in layouts, server actions and route handlers.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = request.cookies.get(SESSION_COOKIE)?.value;
  const roleCookie = request.cookies.get(ROLE_COOKIE)?.value;
  const decision = decideProxy({
    pathname,
    search,
    hasSession: Boolean(session),
    role: roleCookie,
  });
  if (decision.action === "redirect") {
    return NextResponse.redirect(new URL(decision.to, request.url));
  }

  // Forward the path so requireUser() can build a deep-link `next` URL.
  const headers = new Headers(request.headers);
  headers.set(PORTAL_PATH_HEADER, pathname + search);
  const response = NextResponse.next({ request: { headers } });

  // Sliding cookie: refresh browser expiry on every request (no DB). The DB
  // `expires_at` stays authoritative; this only keeps the cookie alive.
  if (session) {
    const role = isUserRole(roleCookie) ? roleCookie : "admin"; // fallback 7d
    const isProd = process.env.NODE_ENV === "production";
    response.cookies.set(SESSION_COOKIE, session, sessionCookieOptions(role, isProd));
    if (isUserRole(roleCookie)) {
      response.cookies.set(ROLE_COOKIE, roleCookie, roleCookieOptions(role, isProd));
    }
  }
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/client/:path*", "/me/:path*", "/login"],
};
