import { eq, sql } from "drizzle-orm";
import { audit } from "../audit";
import { getDb, type Db } from "../db";
import { encodeQrPayload } from "../qr";
import { assignments } from "../schema/employees";
import { clients, sites } from "../schema/clients";
import type { SiteDetail, SiteFormValues, SiteListItem } from "../schemas/sites";
import { buildSitesOrder } from "../sites-query";
import { bytesToHex } from "../tokens";

type Actor = { id: string };

const detailColumns = {
  id: sites.id,
  clientId: sites.clientId,
  name: sites.name,
  address: sites.address,
  lat: sites.lat,
  lng: sites.lng,
  radiusM: sites.radiusM,
  qrVersion: sites.qrVersion,
  isActive: sites.isActive,
  createdAt: sites.createdAt,
};

export async function listSitesForClient(clientId: string, db: Db = getDb()): Promise<SiteListItem[]> {
  return db
    .select({
      ...detailColumns,
      assignmentsCount:
        sql<number>`(select count(*) from ${assignments} where ${assignments.siteId} = ${sites.id} and ${assignments.isActive} = 1)`.mapWith(
          Number,
        ),
    })
    .from(sites)
    .where(eq(sites.clientId, clientId))
    .orderBy(...buildSitesOrder());
}

export async function getSite(id: string, db: Db = getDb()): Promise<SiteDetail | null> {
  const rows = await db.select(detailColumns).from(sites).where(eq(sites.id, id)).limit(1);
  return rows[0] ?? null;
}

/** Site plus the owning client's name, for the printable sticker. */
export async function getSiteWithClient(
  id: string,
  db: Db = getDb(),
): Promise<(SiteDetail & { clientName: string }) | null> {
  const rows = await db
    .select({ ...detailColumns, clientName: clients.name })
    .from(sites)
    .innerJoin(clients, eq(clients.id, sites.clientId))
    .where(eq(sites.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function createSite(
  clientId: string,
  input: SiteFormValues,
  actor: Actor,
  db: Db = getDb(),
): Promise<SiteDetail> {
  const id = crypto.randomUUID();
  await db.insert(sites).values({
    id,
    clientId,
    name: input.name,
    address: input.address,
    lat: input.lat,
    lng: input.lng,
    radiusM: input.radiusM,
    qrSecret: bytesToHex(crypto.getRandomValues(new Uint8Array(32))),
    qrVersion: 1,
    isActive: true,
    createdAt: Date.now(),
  });
  const created = await getSite(id, db);
  if (!created) throw new Error("Site insert did not persist");
  await audit(db, {
    actorUserId: actor.id,
    action: "site.create",
    entityType: "site",
    entityId: id,
    diff: { clientId, name: input.name, radiusM: input.radiusM },
  });
  return created;
}

const EDITABLE = ["name", "address", "lat", "lng", "radiusM"] as const;

/** Partial update. Returns null when the site does not exist. Audits changed fields only. */
export async function updateSite(
  id: string,
  patch: Partial<SiteFormValues>,
  actor: Actor,
  db: Db = getDb(),
): Promise<SiteDetail | null> {
  const current = await getSite(id, db);
  if (!current) return null;

  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const values: Partial<Pick<SiteFormValues, (typeof EDITABLE)[number]>> = {};
  for (const key of EDITABLE) {
    const next = patch[key];
    if (next === undefined || next === current[key]) continue;
    changes[key] = { from: current[key], to: next };
    Object.assign(values, { [key]: next });
  }
  if (Object.keys(changes).length === 0) return current;

  await db.update(sites).set(values).where(eq(sites.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: "site.update",
    entityType: "site",
    entityId: id,
    diff: changes,
  });
  return getSite(id, db);
}

export async function setSiteStatus(
  id: string,
  isActive: boolean,
  actor: Actor,
  db: Db = getDb(),
): Promise<SiteDetail | null> {
  const current = await getSite(id, db);
  if (!current) return null;
  if (current.isActive === isActive) return current;
  await db.update(sites).set({ isActive }).where(eq(sites.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: isActive ? "site.activate" : "site.deactivate",
    entityType: "site",
    entityId: id,
    diff: { isActive: { from: current.isActive, to: isActive } },
  });
  return getSite(id, db);
}

/** Bumps `qr_version` so every printed sticker stops verifying. Atomic increment. */
export async function regenerateSiteQr(
  id: string,
  actor: Actor,
  db: Db = getDb(),
): Promise<SiteDetail | null> {
  const current = await getSite(id, db);
  if (!current) return null;
  await db
    .update(sites)
    .set({ qrVersion: sql`${sites.qrVersion} + 1` })
    .where(eq(sites.id, id));
  const updated = await getSite(id, db);
  if (!updated) return null;
  await audit(db, {
    actorUserId: actor.id,
    action: "site.qr_regenerated",
    entityType: "site",
    entityId: id,
    diff: { qrVersion: { from: current.qrVersion, to: updated.qrVersion } },
  });
  return updated;
}

/** The exact string encoded in the sticker QR (`UPS1.<siteId>.<version>.<mac16>`). Server-only. */
export async function getSiteQrPayload(id: string, db: Db = getDb()): Promise<string | null> {
  const rows = await db
    .select({ qrSecret: sites.qrSecret, qrVersion: sites.qrVersion })
    .from(sites)
    .where(eq(sites.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return encodeQrPayload({ siteId: id, version: row.qrVersion, secretHex: row.qrSecret });
}
