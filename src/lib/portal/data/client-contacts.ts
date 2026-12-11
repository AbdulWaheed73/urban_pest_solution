import { and, asc, desc, eq, ne } from "drizzle-orm";
import { audit } from "../audit";
import { revokeAllSessions } from "../auth";
import { getDb, type Db } from "../db";
import { hashPassword } from "../password";
import { getPasswordPepper } from "../password-env";
import { users } from "../schema/auth";
import { clientContacts } from "../schema/clients";
import type {
  ContactFormValues,
  ContactItem,
  LoginCredentials,
} from "../schemas/contacts";
import { generateTempPassword } from "../temp-password";

type Actor = { id: string };

const cols = {
  id: clientContacts.id,
  clientId: clientContacts.clientId,
  name: clientContacts.name,
  role: clientContacts.role,
  phone: clientContacts.phone,
  email: clientContacts.email,
  isPrimary: clientContacts.isPrimary,
  userId: clientContacts.userId,
  createdAt: clientContacts.createdAt,
  userActive: users.isActive,
};

type Row = Omit<ContactItem, "login"> & { userActive: boolean | null };

function toItem(r: Row): ContactItem {
  const { userActive, ...rest } = r;
  return {
    ...rest,
    login: !r.userId ? "none" : userActive === false ? "disabled" : "active",
  };
}

export async function listContacts(clientId: string, db: Db = getDb()): Promise<ContactItem[]> {
  const rows = await db
    .select(cols)
    .from(clientContacts)
    .leftJoin(users, eq(users.id, clientContacts.userId))
    .where(eq(clientContacts.clientId, clientId))
    .orderBy(desc(clientContacts.isPrimary), asc(clientContacts.name), asc(clientContacts.id));
  return rows.map((r) => toItem(r));
}

export async function getContact(clientId: string, contactId: string, db: Db = getDb()): Promise<ContactItem | null> {
  const rows = await db
    .select(cols)
    .from(clientContacts)
    .leftJoin(users, eq(users.id, clientContacts.userId))
    .where(and(eq(clientContacts.clientId, clientId), eq(clientContacts.id, contactId)))
    .limit(1);
  return rows[0] ? toItem(rows[0]) : null;
}

export async function createContact(
  clientId: string,
  input: ContactFormValues,
  actor: Actor,
  db: Db = getDb(),
): Promise<ContactItem> {
  const id = crypto.randomUUID();
  const insert = db.insert(clientContacts).values({
    id,
    clientId,
    name: input.name,
    role: input.role ?? null,
    phone: input.phone ?? null,
    email: input.email ?? null,
    isPrimary: input.isPrimary,
  });
  if (input.isPrimary) {
    await db.batch([
      db.update(clientContacts).set({ isPrimary: false }).where(eq(clientContacts.clientId, clientId)),
      insert,
    ]);
  } else {
    await insert;
  }
  await audit(db, {
    actorUserId: actor.id,
    action: "client.contact.create",
    entityType: "client",
    entityId: clientId,
    diff: { contactId: id, name: input.name, isPrimary: input.isPrimary },
  });
  const created = await getContact(clientId, id, db);
  if (!created) throw new Error("Contact insert did not persist");
  return created;
}

const EDITABLE = ["name", "role", "phone", "email"] as const;

/** Partial update (isPrimary true also clears the others). Null when the contact is not on this client. */
export async function updateContact(
  clientId: string,
  contactId: string,
  patch: Partial<ContactFormValues>,
  actor: Actor,
  db: Db = getDb(),
): Promise<ContactItem | null> {
  const current = await getContact(clientId, contactId, db);
  if (!current) return null;

  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const values: Record<string, string | null | boolean> = {};
  for (const key of EDITABLE) {
    if (patch[key] === undefined) continue;
    const next = patch[key] ?? null;
    if (next !== current[key]) {
      changes[key] = { from: current[key], to: next };
      values[key] = next;
    }
  }
  const makePrimary = patch.isPrimary === true && !current.isPrimary;
  const clearPrimary = patch.isPrimary === false && current.isPrimary;
  if (makePrimary || clearPrimary) {
    changes.isPrimary = { from: current.isPrimary, to: makePrimary };
    values.isPrimary = makePrimary;
  }
  if (Object.keys(changes).length === 0) return current;

  const update = db.update(clientContacts).set(values).where(eq(clientContacts.id, contactId));
  if (makePrimary) {
    await db.batch([
      db
        .update(clientContacts)
        .set({ isPrimary: false })
        .where(and(eq(clientContacts.clientId, clientId), ne(clientContacts.id, contactId))),
      update,
    ]);
  } else {
    await update;
  }
  await audit(db, {
    actorUserId: actor.id,
    action: "client.contact.update",
    entityType: "client",
    entityId: clientId,
    diff: { contactId, ...changes },
  });
  return getContact(clientId, contactId, db);
}

export async function setPrimaryContact(
  clientId: string,
  contactId: string,
  actor: Actor,
  db: Db = getDb(),
): Promise<ContactItem | null> {
  const current = await getContact(clientId, contactId, db);
  if (!current) return null;
  await db.batch([
    db
      .update(clientContacts)
      .set({ isPrimary: false })
      .where(and(eq(clientContacts.clientId, clientId), ne(clientContacts.id, contactId))),
    db.update(clientContacts).set({ isPrimary: true }).where(eq(clientContacts.id, contactId)),
  ]);
  await audit(db, {
    actorUserId: actor.id,
    action: "client.contact.primary",
    entityType: "client",
    entityId: clientId,
    diff: { contactId },
  });
  return getContact(clientId, contactId, db);
}

/** Deletes the contact. A linked portal login is disabled and its sessions revoked (user row kept for audit). */
export async function deleteContact(
  clientId: string,
  contactId: string,
  actor: Actor,
  db: Db = getDb(),
): Promise<boolean> {
  const current = await getContact(clientId, contactId, db);
  if (!current) return false;
  if (current.userId) {
    await db.update(users).set({ isActive: false }).where(eq(users.id, current.userId));
    await revokeAllSessions(db, current.userId);
  }
  await db.delete(clientContacts).where(eq(clientContacts.id, contactId));
  await audit(db, {
    actorUserId: actor.id,
    action: "client.contact.delete",
    entityType: "client",
    entityId: clientId,
    diff: { contactId, name: current.name, loginDisabled: !!current.userId },
  });
  return true;
}

export type LoginResult =
  | { ok: true; created: boolean; credentials: LoginCredentials }
  | { ok: false; error: "not_found" | "email_required" | "email_taken" };

/** Creates the portal login (first time) or resets its password. The plaintext is returned once, never stored or logged. */
export async function createOrResetLogin(
  clientId: string,
  contactId: string,
  actor: Actor,
  db: Db = getDb(),
): Promise<LoginResult> {
  const contact = await getContact(clientId, contactId, db);
  if (!contact) return { ok: false, error: "not_found" };

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword, getPasswordPepper());

  if (contact.userId) {
    const existing = await db.select({ email: users.email }).from(users).where(eq(users.id, contact.userId)).limit(1);
    const email = existing[0]?.email;
    if (email) {
      await db.update(users).set({ passwordHash }).where(eq(users.id, contact.userId));
      await revokeAllSessions(db, contact.userId);
      await audit(db, {
        actorUserId: actor.id,
        action: "client.login_reset",
        entityType: "client",
        entityId: clientId,
        diff: { contactId, userId: contact.userId },
      });
      return { ok: true, created: false, credentials: { email, tempPassword } };
    }
    // Dangling link (user row gone): fall through and create a fresh login.
  }

  if (!contact.email) return { ok: false, error: "email_required" };
  const email = contact.email.toLowerCase();
  const taken = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (taken.length > 0) return { ok: false, error: "email_taken" };

  const userId = crypto.randomUUID();
  try {
    await db.batch([
      db.insert(users).values({
        id: userId,
        email,
        passwordHash,
        role: "client",
        clientId,
        isActive: true,
      }),
      db.update(clientContacts).set({ userId }).where(eq(clientContacts.id, contactId)),
    ]);
  } catch {
    // Unique index race on users.email.
    return { ok: false, error: "email_taken" };
  }
  await audit(db, {
    actorUserId: actor.id,
    action: "client.login_created",
    entityType: "client",
    entityId: clientId,
    diff: { contactId, userId, email },
  });
  return { ok: true, created: true, credentials: { email, tempPassword } };
}

export type ToggleResult = { ok: true; contact: ContactItem } | { ok: false; error: "not_found" | "no_login" };

export async function setLoginActive(
  clientId: string,
  contactId: string,
  active: boolean,
  actor: Actor,
  db: Db = getDb(),
): Promise<ToggleResult> {
  const contact = await getContact(clientId, contactId, db);
  if (!contact) return { ok: false, error: "not_found" };
  if (!contact.userId) return { ok: false, error: "no_login" };
  await db.update(users).set({ isActive: active }).where(eq(users.id, contact.userId));
  if (!active) await revokeAllSessions(db, contact.userId);
  await audit(db, {
    actorUserId: actor.id,
    action: "client.login_toggled",
    entityType: "client",
    entityId: clientId,
    diff: { contactId, userId: contact.userId, active },
  });
  const updated = await getContact(clientId, contactId, db);
  return { ok: true, contact: updated ?? contact };
}
