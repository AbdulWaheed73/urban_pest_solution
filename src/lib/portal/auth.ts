import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, lt, ne } from "drizzle-orm";
import { getDb, schema, type Db } from "./db";
import { randomToken, sha256Hex } from "./tokens";
import type { UserRole } from "./schema/auth";
import {
  PORTAL_PATH_HEADER,
  ROLE_COOKIE,
  SESSION_COOKIE,
  safeNextPath,
  roleCookieOptions,
  roleHome,
  sessionCookieOptions,
  sessionMaxAgeSeconds,
  shouldSlideSession,
} from "./auth-helpers";

export { roleHome };

export type CurrentUser = {
  id: string;
  email: string;
  role: UserRole;
  clientId: string | null;
  employeeId: string | null;
};

const isProd = () => process.env.NODE_ENV === "production";

export async function createSession(
  db: Db,
  userId: string,
  role: UserRole,
  userAgent: string | null,
): Promise<void> {
  const token = randomToken(32);
  const now = Date.now();
  await db.insert(schema.sessions).values({
    id: crypto.randomUUID(),
    userId,
    tokenHash: await sha256Hex(token),
    expiresAt: now + sessionMaxAgeSeconds(role) * 1000,
    lastSeenAt: now,
    userAgent: userAgent?.slice(0, 255) ?? null,
    createdAt: now,
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions(role, isProd()));
  store.set(ROLE_COOKIE, role, roleCookieOptions(role, isProd()));
}

/** Hash of the current request's session cookie, or null. */
export async function currentTokenHash(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? sha256Hex(token) : null;
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = getDb();
  const tokenHash = await sha256Hex(token);
  const row = await db
    .select({
      sessionId: schema.sessions.id,
      expiresAt: schema.sessions.expiresAt,
      lastSeenAt: schema.sessions.lastSeenAt,
      id: schema.users.id,
      email: schema.users.email,
      role: schema.users.role,
      clientId: schema.users.clientId,
      employeeId: schema.users.employeeId,
      isActive: schema.users.isActive,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(eq(schema.sessions.tokenHash, tokenHash))
    .get();
  if (!row) return null;

  const now = Date.now();
  if (row.expiresAt <= now) {
    await db.delete(schema.sessions).where(eq(schema.sessions.id, row.sessionId));
    return null;
  }
  if (!row.isActive) return null;

  if (shouldSlideSession(row.lastSeenAt, now)) {
    const maxAge = sessionMaxAgeSeconds(row.role);
    await db
      .update(schema.sessions)
      .set({ expiresAt: now + maxAge * 1000, lastSeenAt: now })
      .where(eq(schema.sessions.id, row.sessionId));
    try {
      // Only possible in server actions / route handlers; Server Components
      // cannot set cookies, so the browser cookie then keeps its original expiry.
      store.set(SESSION_COOKIE, token, sessionCookieOptions(row.role, isProd()));
      store.set(ROLE_COOKIE, row.role, roleCookieOptions(row.role, isProd()));
    } catch {
      /* read-only cookie context */
    }
  }

  return {
    id: row.id,
    email: row.email,
    role: row.role,
    clientId: row.clientId,
    employeeId: row.employeeId,
  };
});

export async function requireUser(
  role?: UserRole | UserRole[],
  explicitNext?: string,
): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const next =
      safeNextPath(explicitNext) ?? safeNextPath((await headers()).get(PORTAL_PATH_HEADER));
    const hasCookie = Boolean((await cookies()).get(SESSION_COOKIE)?.value);
    const params = new URLSearchParams();
    if (next) params.set("next", next);
    // Stale cookie: tell proxy not to bounce /login back to the role home.
    if (hasCookie) params.set("expired", "1");
    const qs = params.toString();
    redirect(qs ? `/login?${qs}` : "/login");
  }
  if (role) {
    const allowed = Array.isArray(role) ? role : [role];
    if (!allowed.includes(user.role)) redirect(roleHome(user.role));
  }
  return user;
}

/** Delete the DB row of the incoming session cookie (if any) without touching cookies. */
export async function dropIncomingSession(db: Db): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return;
  await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, await sha256Hex(token)));
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = getDb();
    await db
      .delete(schema.sessions)
      .where(eq(schema.sessions.tokenHash, await sha256Hex(token)));
  }
  store.delete(SESSION_COOKIE);
  store.delete(ROLE_COOKIE);
}

export async function revokeAllSessions(db: Db, userId: string): Promise<void> {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export async function revokeOtherSessions(
  db: Db,
  userId: string,
  keepTokenHash: string | null,
): Promise<void> {
  await db
    .delete(schema.sessions)
    .where(
      keepTokenHash
        ? and(eq(schema.sessions.userId, userId), ne(schema.sessions.tokenHash, keepTokenHash))
        : eq(schema.sessions.userId, userId),
    );
}

/** Housekeeping helper for cron: drop expired rows. */
export async function purgeExpiredSessions(db: Db, now = Date.now()): Promise<void> {
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, now));
}

/** Cron housekeeping: drop login attempts older than `olderThanMs` (a duration). */
export async function purgeLoginAttempts(db: Db, olderThanMs: number, now = Date.now()): Promise<void> {
  await db.delete(schema.loginAttempts).where(lt(schema.loginAttempts.at, now - olderThanMs));
}
