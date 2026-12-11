import { eq, sql } from "drizzle-orm";
import { audit } from "../audit";
import { getDb, type Db } from "../db";
import { buildDocumentsOrder, buildDocumentsWhere } from "../documents-query";
import { users } from "../schema/auth";
import { clients, documents } from "../schema/clients";
import { employees } from "../schema/employees";
import type { DocumentItem, DocumentOwnerType } from "../schemas/documents";

type Actor = { id: string };

const cols = {
  id: documents.id,
  ownerType: documents.ownerType,
  ownerId: documents.ownerId,
  title: documents.title,
  mime: documents.mime,
  sizeBytes: documents.sizeBytes,
  uploadedByUserId: documents.uploadedByUserId,
  uploadedByEmail: users.email,
  createdAt: documents.createdAt,
};

/** Never expose the storage key to API consumers. */
function publicItem({ r2Key: _r2Key, ...item }: DocumentItem & { r2Key: string }): DocumentItem {
  return item;
}

export async function ownerExists(ownerType: DocumentOwnerType, ownerId: string, db: Db = getDb()): Promise<boolean> {
  const rows =
    ownerType === "client"
      ? await db.select({ id: clients.id }).from(clients).where(eq(clients.id, ownerId)).limit(1)
      : await db.select({ id: employees.id }).from(employees).where(eq(employees.id, ownerId)).limit(1);
  return rows.length > 0;
}

export async function listDocuments(
  params: {
    ownerType: DocumentOwnerType;
    ownerId: string;
    page: number;
    pageSize: number;
    q: string;
    sort: { key: string; dir: "asc" | "desc" };
  },
  db: Db = getDb(),
): Promise<{ items: DocumentItem[]; total: number }> {
  const where = buildDocumentsWhere(params);
  const [items, totalRows] = await Promise.all([
    db
      .select(cols)
      .from(documents)
      .leftJoin(users, eq(users.id, documents.uploadedByUserId))
      .where(where)
      .orderBy(...buildDocumentsOrder(params.sort))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(documents).where(where),
  ]);
  return { items, total: totalRows[0]?.n ?? 0 };
}

export async function getDocument(id: string, db: Db = getDb()): Promise<(DocumentItem & { r2Key: string }) | null> {
  const rows = await db
    .select({ ...cols, r2Key: documents.r2Key })
    .from(documents)
    .leftJoin(users, eq(users.id, documents.uploadedByUserId))
    .where(eq(documents.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function createDocument(
  input: {
    id: string;
    ownerType: DocumentOwnerType;
    ownerId: string;
    title: string;
    r2Key: string;
    mime: string;
    sizeBytes: number;
  },
  actor: Actor,
  db: Db = getDb(),
): Promise<DocumentItem> {
  await db.insert(documents).values({ ...input, uploadedByUserId: actor.id });
  await audit(db, {
    actorUserId: actor.id,
    action: "document.create",
    entityType: input.ownerType,
    entityId: input.ownerId,
    diff: { documentId: input.id, title: input.title, mime: input.mime, sizeBytes: input.sizeBytes },
  });
  const created = await getDocument(input.id, db);
  if (!created) throw new Error("Document insert did not persist");
  return publicItem(created);
}

export async function renameDocument(
  id: string,
  title: string,
  actor: Actor,
  db: Db = getDb(),
): Promise<DocumentItem | null> {
  const current = await getDocument(id, db);
  if (!current) return null;
  if (current.title === title) return publicItem(current);
  await db.update(documents).set({ title }).where(eq(documents.id, id));
  await audit(db, {
    actorUserId: actor.id,
    action: "document.update",
    entityType: current.ownerType,
    entityId: current.ownerId,
    diff: { documentId: id, title: { from: current.title, to: title } },
  });
  const updated = await getDocument(id, db);
  return updated ? publicItem(updated) : null;
}

export async function deleteDocumentRow(id: string, actor: Actor, db: Db = getDb()): Promise<void> {
  const current = await getDocument(id, db);
  await db.delete(documents).where(eq(documents.id, id));
  if (current) {
    await audit(db, {
      actorUserId: actor.id,
      action: "document.delete",
      entityType: current.ownerType,
      entityId: current.ownerId,
      diff: { documentId: id, title: current.title },
    });
  }
}
