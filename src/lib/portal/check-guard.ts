import "server-only";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import type { CurrentUser } from "./auth";
import { DEVICE_COOKIE } from "./auth-helpers";
import type { Db } from "./db";
import { HttpError } from "./http";
import { employees } from "./schema/employees";
import { sha256Hex } from "./tokens";

/** SPEC 5.1: the employee's phone must be the one bound at login. Returns the device hash. */
export async function requireBoundDevice(db: Db, user: CurrentUser): Promise<{ employeeId: string; deviceHash: string }> {
  if (!user.employeeId) throw new HttpError(403, "forbidden", "This account is not linked to an employee");
  const rows = await db
    .select({ hash: employees.deviceTokenHash })
    .from(employees)
    .where(eq(employees.id, user.employeeId))
    .limit(1);
  const bound = rows[0]?.hash ?? null;
  if (!bound) {
    throw new HttpError(403, "DEVICE_UNBOUND", "Sign out and sign in again on this phone to register it.");
  }
  const cookie = (await cookies()).get(DEVICE_COOKIE)?.value;
  const presented = cookie ? await sha256Hex(cookie) : null;
  if (!presented || presented !== bound) {
    throw new HttpError(403, "DEVICE_MISMATCH", "This phone is not your registered device. Ask admin to reset it.");
  }
  return { employeeId: user.employeeId, deviceHash: bound };
}

export async function currentDeviceHash(): Promise<string | null> {
  const cookie = (await cookies()).get(DEVICE_COOKIE)?.value;
  return cookie ? sha256Hex(cookie) : null;
}
