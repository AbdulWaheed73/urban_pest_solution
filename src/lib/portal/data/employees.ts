import { and, eq, sql } from "drizzle-orm";
import { audit } from "../audit";
import { revokeAllSessions } from "../auth";
import { getDb, type Db } from "../db";
import { buildEmployeesOrder, buildEmployeesWhere } from "../employees-query";
import { todayPk } from "../dates";
import { hashPassword } from "../password";
import { getPasswordPepper } from "../password-env";
import { users } from "../schema/auth";
import { employees } from "../schema/employees";
import type { LoginCredentials } from "../schemas/contacts";
import type {
  EmployeeDetail,
  EmployeeFormValues,
  EmployeeListItem,
  EmployeeStatus,
  EmployeeStatusFilter,
} from "../schemas/employees";
import { generateTempPassword } from "../temp-password";

type Actor = { id: string };

const listColumns = {
  id: employees.id,
  fullName: employees.fullName,
  phone: employees.phone,
  cnic: employees.cnic,
  designation: employees.designation,
  joinedOn: employees.joinedOn,
  endedOn: employees.endedOn,
  baseSalary: employees.baseSalary,
  status: employees.status,
  photoKey: employees.photoKey,
  updatedAt: employees.updatedAt,
  createdAt: employees.createdAt,
  userId: users.id,
  userActive: users.isActive,
  loginEmail: users.email,
  deviceTokenHash: employees.deviceTokenHash,
  deviceLabel: employees.deviceLabel,
  deviceBoundAt: employees.deviceBoundAt,
};

type Row = Omit<EmployeeListItem, "hasLogin" | "loginActive" | "deviceBound"> & {
  userId: string | null;
  userActive: boolean | null;
  loginEmail: string | null;
  deviceTokenHash: string | null;
  deviceLabel: string | null;
  deviceBoundAt: number | null;
};

function toListItem(r: Row): EmployeeListItem {
  return {
    id: r.id,
    fullName: r.fullName,
    phone: r.phone,
    cnic: r.cnic,
    designation: r.designation,
    joinedOn: r.joinedOn,
    endedOn: r.endedOn,
    baseSalary: r.baseSalary,
    status: r.status,
    photoKey: r.photoKey,
    hasLogin: r.userId !== null,
    loginActive: r.userId === null ? null : r.userActive === true,
    deviceBound: r.deviceTokenHash !== null,
    updatedAt: r.updatedAt,
    createdAt: r.createdAt,
  };
}

function toDetail(r: Row): EmployeeDetail {
  return {
    ...toListItem(r),
    loginEmail: r.loginEmail,
    deviceLabel: r.deviceLabel,
    deviceBoundAt: r.deviceBoundAt,
  };
}

export async function listEmployees(
  params: {
    page: number;
    pageSize: number;
    q: string;
    status: EmployeeStatusFilter;
    sort: { key: string; dir: "asc" | "desc" };
  },
  db: Db = getDb(),
): Promise<{ items: EmployeeListItem[]; total: number }> {
  const where = buildEmployeesWhere({ q: params.q, status: params.status });
  const [rows, totalRows] = await Promise.all([
    db
      .select(listColumns)
      .from(employees)
      .leftJoin(users, eq(users.employeeId, employees.id))
      .where(where)
      .orderBy(...buildEmployeesOrder(params.sort))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(employees)
      .where(where),
  ]);
  return { items: rows.map(toListItem), total: totalRows[0]?.n ?? 0 };
}

export async function getEmployee(id: string, db: Db = getDb()): Promise<EmployeeDetail | null> {
  const rows = await db
    .select(listColumns)
    .from(employees)
    .leftJoin(users, eq(users.employeeId, employees.id))
    .where(eq(employees.id, id))
    .limit(1);
  return rows[0] ? toDetail(rows[0]) : null;
}

export async function createEmployee(
  input: EmployeeFormValues,
  actor: Actor,
  db: Db = getDb(),
): Promise<EmployeeDetail> {
  const id = crypto.randomUUID();
  const now = Date.now();
  await db.insert(employees).values({
    id,
    fullName: input.fullName,
    phone: input.phone,
    cnic: input.cnic ?? null,
    designation: input.designation ?? null,
    joinedOn: input.joinedOn,
    endedOn: input.endedOn ?? null,
    baseSalary: input.baseSalary,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  const created = await getEmployee(id, db);
  if (!created) throw new Error("Employee insert did not persist");
  await audit(db, {
    actorUserId: actor.id,
    action: "employee.create",
    entityType: "employee",
    entityId: id,
    diff: { fullName: input.fullName, joinedOn: input.joinedOn, baseSalary: input.baseSalary },
  });
  return created;
}

const EDITABLE = ["fullName", "phone", "cnic", "designation", "joinedOn", "endedOn", "baseSalary"] as const;

export type UpdateResult =
  | { ok: true; employee: EmployeeDetail }
  | { ok: false; error: "not_found" | "ended_before_joined" };

/** Partial update. Audits changed fields only; a salary change gets its own `employee.salary_changed` row. */
export async function updateEmployee(
  id: string,
  patch: Partial<EmployeeFormValues>,
  actor: Actor,
  db: Db = getDb(),
): Promise<UpdateResult> {
  const current = await getEmployee(id, db);
  if (!current) return { ok: false, error: "not_found" };

  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const values: Record<string, string | number | null> = {};
  for (const key of EDITABLE) {
    if (patch[key] === undefined) continue;
    const next = patch[key] ?? null;
    if (next !== current[key]) {
      changes[key] = { from: current[key], to: next };
      values[key] = next;
    }
  }
  if (Object.keys(changes).length === 0) return { ok: true, employee: current };

  const joinedOn = (values.joinedOn as string | undefined) ?? current.joinedOn;
  const endedOn = "endedOn" in values ? (values.endedOn as string | null) : current.endedOn;
  if (endedOn && endedOn < joinedOn) return { ok: false, error: "ended_before_joined" };

  await db
    .update(employees)
    .set({ ...values, updatedAt: Date.now() })
    .where(eq(employees.id, id));

  const { baseSalary, ...others } = changes;
  if (Object.keys(others).length > 0) {
    await audit(db, {
      actorUserId: actor.id,
      action: "employee.update",
      entityType: "employee",
      entityId: id,
      diff: others,
    });
  }
  if (baseSalary) {
    await audit(db, {
      actorUserId: actor.id,
      action: "employee.salary_changed",
      entityType: "employee",
      entityId: id,
      diff: { old: baseSalary.from, new: baseSalary.to },
    });
  }
  const updated = await getEmployee(id, db);
  return { ok: true, employee: updated ?? current };
}

/**
 * Deactivate: `endedOn` defaults to today (PKT) when empty and the linked login is disabled and signed out.
 * Activate: `endedOn` is cleared and an existing login is re-enabled.
 */
export async function setEmployeeStatus(
  id: string,
  status: EmployeeStatus,
  actor: Actor,
  db: Db = getDb(),
): Promise<EmployeeDetail | null> {
  const current = await getEmployee(id, db);
  if (!current) return null;
  if (current.status === status) return current;

  const deactivating = status === "inactive";
  const endedOn = deactivating ? (current.endedOn ?? todayPk()) : null;
  await db
    .update(employees)
    .set({ status, endedOn, updatedAt: Date.now() })
    .where(eq(employees.id, id));
  const linked = await db.select({ id: users.id }).from(users).where(eq(users.employeeId, id));
  for (const u of linked) {
    await db.update(users).set({ isActive: !deactivating }).where(eq(users.id, u.id));
    if (deactivating) await revokeAllSessions(db, u.id);
  }
  await audit(db, {
    actorUserId: actor.id,
    action: deactivating ? "employee.deactivate" : "employee.activate",
    entityType: "employee",
    entityId: id,
    diff: {
      status: { from: current.status, to: status },
      endedOn: { from: current.endedOn, to: endedOn },
      loginToggled: linked.length > 0,
    },
  });
  return getEmployee(id, db);
}

export async function setEmployeePhotoKey(
  id: string,
  photoKey: string | null,
  actor: Actor,
  db: Db = getDb(),
): Promise<void> {
  const current = await getEmployee(id, db);
  await db.update(employees).set({ photoKey, updatedAt: Date.now() }).where(eq(employees.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: photoKey ? "employee.photo.set" : "employee.photo.remove",
    entityType: "employee",
    entityId: id,
    diff: { photoKey: { from: current?.photoKey ?? null, to: photoKey } },
  });
}

export type LoginResult =
  | { ok: true; created: boolean; credentials: LoginCredentials }
  | { ok: false; error: "not_found" | "email_taken" };

/** Creates the employee login (first time) or resets its password. The plaintext is returned once, never stored or logged. */
export async function createOrResetEmployeeLogin(
  id: string,
  email: string,
  actor: Actor,
  db: Db = getDb(),
): Promise<LoginResult> {
  const employee = await getEmployee(id, db);
  if (!employee) return { ok: false, error: "not_found" };

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword, getPasswordPepper());

  const existing = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.employeeId, id))
    .limit(1);
  if (existing[0]) {
    await db.update(users).set({ passwordHash }).where(eq(users.id, existing[0].id));
    await revokeAllSessions(db, existing[0].id);
    await audit(db, {
      actorUserId: actor.id,
      action: "employee.login_reset",
      entityType: "employee",
      entityId: id,
      diff: { userId: existing[0].id },
    });
    return { ok: true, created: false, credentials: { email: existing[0].email, tempPassword } };
  }

  const normalised = email.toLowerCase();
  const taken = await db.select({ id: users.id }).from(users).where(eq(users.email, normalised)).limit(1);
  if (taken.length > 0) return { ok: false, error: "email_taken" };

  const userId = crypto.randomUUID();
  try {
    await db.insert(users).values({
      id: userId,
      email: normalised,
      passwordHash,
      role: "employee",
      employeeId: id,
      isActive: employee.status === "active",
    });
  } catch {
    // Unique index race on users.email.
    return { ok: false, error: "email_taken" };
  }
  await audit(db, {
    actorUserId: actor.id,
    action: "employee.login_created",
    entityType: "employee",
    entityId: id,
    diff: { userId, email: normalised },
  });
  return { ok: true, created: true, credentials: { email: normalised, tempPassword } };
}

export type ToggleResult =
  | { ok: true; employee: EmployeeDetail }
  | { ok: false; error: "not_found" | "no_login" };

export async function setEmployeeLoginActive(
  id: string,
  active: boolean,
  actor: Actor,
  db: Db = getDb(),
): Promise<ToggleResult> {
  const employee = await getEmployee(id, db);
  if (!employee) return { ok: false, error: "not_found" };
  const linked = await db.select({ id: users.id }).from(users).where(eq(users.employeeId, id));
  if (linked.length === 0) return { ok: false, error: "no_login" };
  for (const u of linked) {
    await db.update(users).set({ isActive: active }).where(eq(users.id, u.id));
    if (!active) await revokeAllSessions(db, u.id);
  }
  await audit(db, {
    actorUserId: actor.id,
    action: "employee.login_toggled",
    entityType: "employee",
    entityId: id,
    diff: { active },
  });
  return { ok: true, employee: (await getEmployee(id, db)) ?? employee };
}

/** Nulls the device binding so the employee's next login binds a new phone. */
export async function resetEmployeeDevice(
  id: string,
  actor: Actor,
  db: Db = getDb(),
): Promise<EmployeeDetail | null> {
  const current = await getEmployee(id, db);
  if (!current) return null;
  await db
    .update(employees)
    .set({ deviceTokenHash: null, deviceLabel: null, deviceBoundAt: null })
    .where(and(eq(employees.id, id)));
  await audit(db, {
    actorUserId: actor.id,
    action: "employee.device_reset",
    entityType: "employee",
    entityId: id,
    diff: { label: current.deviceLabel, boundAt: current.deviceBoundAt },
  });
  return getEmployee(id, db);
}
