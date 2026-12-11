import { eq, sql } from "drizzle-orm";
import { audit } from "../audit";
import { buildClientsOrder, buildClientsWhere } from "../clients-query";
import { getDb, type Db } from "../db";
import { clients, sites } from "../schema/clients";
import type {
  ClientDetail,
  ClientFormValues,
  ClientListItem,
  ClientStatus,
  ClientStatusFilter,
} from "../schemas/clients";

type Actor = { id: string };

const detailColumns = {
  id: clients.id,
  name: clients.name,
  legalName: clients.legalName,
  address: clients.address,
  city: clients.city,
  phone: clients.phone,
  email: clients.email,
  logoKey: clients.logoKey,
  notes: clients.notes,
  status: clients.status,
  createdAt: clients.createdAt,
  updatedAt: clients.updatedAt,
};

export async function listClients(
  params: {
    page: number;
    pageSize: number;
    q: string;
    status: ClientStatusFilter;
    sort: { key: string; dir: "asc" | "desc" };
  },
  db: Db = getDb(),
): Promise<{ items: ClientListItem[]; total: number }> {
  const where = buildClientsWhere({ q: params.q, status: params.status });
  const [items, totalRows] = await Promise.all([
    db
      .select({
        id: clients.id,
        name: clients.name,
        legalName: clients.legalName,
        city: clients.city,
        phone: clients.phone,
        email: clients.email,
        status: clients.status,
        logoKey: clients.logoKey,
        createdAt: clients.createdAt,
        updatedAt: clients.updatedAt,
        sitesCount: sql<number>`(select count(*) from ${sites} where ${sites.clientId} = ${clients.id})`.mapWith(Number),
      })
      .from(clients)
      .where(where)
      .orderBy(...buildClientsOrder(params.sort))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(clients)
      .where(where),
  ]);
  return { items, total: totalRows[0]?.n ?? 0 };
}

export async function getClient(id: string, db: Db = getDb()): Promise<ClientDetail | null> {
  const rows = await db.select(detailColumns).from(clients).where(eq(clients.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createClient(
  input: ClientFormValues,
  actor: Actor,
  db: Db = getDb(),
): Promise<ClientDetail> {
  const id = crypto.randomUUID();
  const now = Date.now();
  await db.insert(clients).values({
    id,
    name: input.name,
    legalName: input.legalName ?? null,
    address: input.address,
    city: input.city,
    phone: input.phone ?? null,
    email: input.email ?? null,
    notes: input.notes ?? null,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  const created = await getClient(id, db);
  if (!created) throw new Error("Client insert did not persist");
  await audit(db, {
    actorUserId: actor.id,
    action: "client.create",
    entityType: "client",
    entityId: id,
    diff: { name: input.name, city: input.city },
  });
  return created;
}

const EDITABLE = ["name", "legalName", "address", "city", "phone", "email", "notes"] as const;

/** Partial update. Returns null when the client does not exist. Audits changed fields only. */
export async function updateClient(
  id: string,
  patch: Partial<ClientFormValues>,
  actor: Actor,
  db: Db = getDb(),
): Promise<ClientDetail | null> {
  const current = await getClient(id, db);
  if (!current) return null;

  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const values: Partial<Record<(typeof EDITABLE)[number], string | null>> = {};
  for (const key of EDITABLE) {
    if (!(key in patch) || patch[key] === undefined) continue;
    const next = patch[key] ?? null;
    if (next !== current[key]) {
      changes[key] = { from: current[key], to: next };
      values[key] = next;
    }
  }
  if (Object.keys(changes).length === 0) return current;

  await db
    .update(clients)
    .set({ ...(values as Record<string, string | null>), updatedAt: Date.now() })
    .where(eq(clients.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: "client.update",
    entityType: "client",
    entityId: id,
    diff: changes,
  });
  return getClient(id, db);
}

export async function setClientStatus(
  id: string,
  status: ClientStatus,
  actor: Actor,
  db: Db = getDb(),
): Promise<ClientDetail | null> {
  const current = await getClient(id, db);
  if (!current) return null;
  if (current.status === status) return current;
  await db.update(clients).set({ status, updatedAt: Date.now() }).where(eq(clients.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: status === "active" ? "client.activate" : "client.deactivate",
    entityType: "client",
    entityId: id,
    diff: { status: { from: current.status, to: status } },
  });
  return getClient(id, db);
}

export async function setClientLogoKey(
  id: string,
  logoKey: string | null,
  actor: Actor,
  db: Db = getDb(),
): Promise<void> {
  const current = await getClient(id, db);
  await db.update(clients).set({ logoKey, updatedAt: Date.now() }).where(eq(clients.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: logoKey ? "client.logo.set" : "client.logo.remove",
    entityType: "client",
    entityId: id,
    diff: { logoKey: { from: current?.logoKey ?? null, to: logoKey } },
  });
}
