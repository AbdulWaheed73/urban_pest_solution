"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema, type Db } from "../db";
import { hashPassword, needsRehash, verifyPassword } from "../password";
import { getPasswordPepper } from "../password-env";
import { randomToken, sha256Hex } from "../tokens";
import {
  createSession,
  currentTokenHash,
  destroySession,
  dropIncomingSession,
  requireUser,
  revokeOtherSessions,
  roleHome,
} from "../auth";
import {
  DEVICE_COOKIE,
  RATE_LIMIT_MAX_PER_EMAIL,
  RATE_LIMIT_MAX_PER_IP,
  RATE_LIMIT_WINDOW_MS,
  deviceCookieOptions,
  isRateLimited,
  safeNextPath,
} from "../auth-helpers";

export type LoginState = {
  error?: string;
  fieldErrors?: { email?: string; password?: string };
  email?: string;
};

export type ChangePasswordState = {
  error?: string;
  fieldErrors?: { currentPassword?: string; newPassword?: string; confirmPassword?: string };
  success?: boolean;
};

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  password: z.string().min(1, "Enter your password"),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "Use at least 8 characters").max(200),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

const DUMMY_HASH = "pbkdf2p$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAA";
const GENERIC_LOGIN_ERROR = "Invalid email or password";
const RATE_LIMIT_ERROR = "Too many attempts. Try again in 15 minutes.";

async function writeAudit(
  db: Db,
  actorUserId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  diff?: Record<string, unknown>,
) {
  // src/lib/portal/audit.ts is owned by another ticket; this is a minimal local insert.
  await db.insert(schema.auditLog).values({
    id: crypto.randomUUID(),
    actorUserId,
    action,
    entityType,
    entityId,
    diffJson: diff ? JSON.stringify(diff) : null,
  });
}

/** Cloudflare sets cf-connecting-ip; x-forwarded-for is client-spoofable and never read. */
async function clientIp(): Promise<string | null> {
  return (await headers()).get("cf-connecting-ip") || null;
}

async function failedAttemptCount(
  db: Db,
  column: "email" | "ip",
  value: string,
  now: number,
): Promise<number> {
  const col = column === "email" ? schema.loginAttempts.email : schema.loginAttempts.ip;
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.loginAttempts)
    .where(
      and(
        eq(col, value),
        eq(schema.loginAttempts.success, false),
        gt(schema.loginAttempts.at, now - RATE_LIMIT_WINDOW_MS),
      ),
    )
    .get();
  return Number(row?.n ?? 0);
}

async function isLimited(db: Db, email: string, ip: string | null, now: number): Promise<boolean> {
  if (isRateLimited(await failedAttemptCount(db, "email", email, now), RATE_LIMIT_MAX_PER_EMAIL)) {
    return true;
  }
  return ip !== null && isRateLimited(await failedAttemptCount(db, "ip", ip, now), RATE_LIMIT_MAX_PER_IP);
}

async function recordAttempt(db: Db, email: string, ip: string | null, now: number, success: boolean) {
  await db.insert(schema.loginAttempts).values({
    id: crypto.randomUUID(),
    email,
    ip: ip ?? "",
    at: now,
    success,
  });
}

async function clearFailedAttempts(db: Db, email: string) {
  await db
    .delete(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.email, email), eq(schema.loginAttempts.success, false)));
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const rawEmail = String(formData.get("email") ?? "").trim();
  if (!parsed.success) {
    const fe = z.flattenError(parsed.error).fieldErrors;
    return {
      email: rawEmail,
      fieldErrors: { email: fe.email?.[0], password: fe.password?.[0] },
    };
  }
  const { email, password } = parsed.data;
  const next = safeNextPath(String(formData.get("next") ?? ""));

  const db = getDb();
  const ip = await clientIp();
  const now = Date.now();

  if (await isLimited(db, email, ip, now)) {
    return { error: RATE_LIMIT_ERROR, email };
  }

  const user = await db.select().from(schema.users).where(eq(schema.users.email, email)).get();
  // Always run a verification so timing does not reveal whether the email exists.
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH, getPasswordPepper());
  const success = Boolean(user && ok && user.isActive);

  await recordAttempt(db, email, ip, now, success);

  if (!user || !success) return { error: GENERIC_LOGIN_ERROR, email };

  if (needsRehash(user.passwordHash)) {
    await db
      .update(schema.users)
      .set({ passwordHash: await hashPassword(password, getPasswordPepper()) })
      .where(eq(schema.users.id, user.id));
  }
  await db.update(schema.users).set({ lastLoginAt: now }).where(eq(schema.users.id, user.id));

  const userAgent = (await headers()).get("user-agent");
  await clearFailedAttempts(db, email);
  await dropIncomingSession(db); // do not orphan a live session on re-login
  await createSession(db, user.id, user.role, userAgent);

  if (user.role === "employee" && user.employeeId) {
    await bindEmployeeDevice(db, user.employeeId, userAgent);
  }

  await writeAudit(db, user.id, "auth.login", "user", user.id, { ip: ip ?? "" });

  redirect(next ?? roleHome(user.role));
}

/** SPEC 5.1: bind on first login only. A mismatch is enforced later at /challenge. */
async function bindEmployeeDevice(db: Db, employeeId: string, userAgent: string | null) {
  const employee = await db
    .select({ deviceTokenHash: schema.employees.deviceTokenHash })
    .from(schema.employees)
    .where(eq(schema.employees.id, employeeId))
    .get();
  if (!employee || employee.deviceTokenHash) return;

  const token = randomToken(32);
  await db
    .update(schema.employees)
    .set({
      deviceTokenHash: await sha256Hex(token),
      deviceLabel: userAgent?.slice(0, 255) ?? null,
      deviceBoundAt: Date.now(),
    })
    .where(eq(schema.employees.id, employeeId));
  (await cookies()).set(DEVICE_COOKIE, token, deviceCookieOptions(process.env.NODE_ENV === "production"));
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/login");
}

export async function changePassword(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    const fe = z.flattenError(parsed.error).fieldErrors;
    return {
      fieldErrors: {
        currentPassword: fe.currentPassword?.[0],
        newPassword: fe.newPassword?.[0],
        confirmPassword: fe.confirmPassword?.[0],
      },
    };
  }

  const db = getDb();
  const now = Date.now();
  const ip = await clientIp();
  if (await isLimited(db, user.email, ip, now)) {
    return { error: RATE_LIMIT_ERROR };
  }
  const row = await db
    .select({ passwordHash: schema.users.passwordHash })
    .from(schema.users)
    .where(eq(schema.users.id, user.id))
    .get();
  if (!row || !(await verifyPassword(parsed.data.currentPassword, row.passwordHash, getPasswordPepper()))) {
    await recordAttempt(db, user.email, ip, now, false);
    return { fieldErrors: { currentPassword: "Current password is incorrect" } };
  }

  await db
    .update(schema.users)
    .set({ passwordHash: await hashPassword(parsed.data.newPassword, getPasswordPepper()) })
    .where(eq(schema.users.id, user.id));
  await clearFailedAttempts(db, user.email);
  await revokeOtherSessions(db, user.id, await currentTokenHash());
  await writeAudit(db, user.id, "auth.password_change", "user", user.id);
  return { success: true };
}
