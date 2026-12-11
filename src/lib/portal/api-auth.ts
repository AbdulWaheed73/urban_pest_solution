import { getCurrentUser, type CurrentUser } from "./auth";
import type { UserRole } from "./schema/auth";
import { HttpError } from "./http";
import { idSchema } from "./schemas/common";

/**
 * Route-handler flavour of `requireUser`: `requireUser` redirects (a thrown NEXT_REDIRECT,
 * which `handleRoute` would turn into a 500), so API routes get a 401/403 JSON error instead.
 * Mutating requests must also be same-origin when the browser sends an Origin header.
 */
export async function requireApiUser(
  request: Request,
  role: UserRole | UserRole[],
): Promise<CurrentUser> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    if (origin) {
      let sameOrigin = false;
      try {
        sameOrigin = new URL(origin).host === new URL(request.url).host;
      } catch {
        // "Origin: null" and other unparseable values are treated as cross-origin.
      }
      if (!sameOrigin) throw new HttpError(403, "forbidden_origin", "Cross-origin request blocked");
    }
  }
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "unauthorized", "Sign in required");
  const allowed = Array.isArray(role) ? role : [role];
  if (!allowed.includes(user.role)) throw new HttpError(403, "forbidden", "You do not have access");
  return user;
}

/** Awaits a dynamic route param and validates it as a UUID; anything else is a 404. */
export async function uuidParam(
  params: Promise<Record<string, string>>,
  name: string,
  notFoundMessage: string,
): Promise<string> {
  const value = (await params)[name];
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw new HttpError(404, "not_found", notFoundMessage);
  return parsed.data;
}
