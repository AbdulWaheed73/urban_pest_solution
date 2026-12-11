import type { Db } from "./db";
import { auditLog } from "./schema/auth";

export interface AuditEntry {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  diff?: unknown;
}

/** Records an audit row. Never throws: audit failure must not break the user action. */
export async function audit(db: Db, entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLog).values({
      id: crypto.randomUUID(),
      actorUserId: entry.actorUserId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      diffJson: entry.diff === undefined ? null : JSON.stringify(entry.diff),
    });
  } catch (err) {
    console.error("audit failed", err);
  }
}
