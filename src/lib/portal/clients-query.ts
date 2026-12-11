import { and, asc, desc, sql, type SQL } from "drizzle-orm";
import { clients } from "./schema/clients";
import type { ClientStatusFilter } from "./schemas/clients";

/** Escapes LIKE wildcards so user input is matched literally (paired with `escape '\'`). */
export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export function parseStatusFilter(raw: string | null | undefined): ClientStatusFilter {
  return raw === "active" || raw === "inactive" ? raw : "all";
}

/** WHERE clause for the clients list: text search (case-insensitive) + status filter. */
export function buildClientsWhere(opts: { q: string; status: ClientStatusFilter }): SQL | undefined {
  const parts: SQL[] = [];
  const q = opts.q.trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    const like = (col: SQL | unknown) => sql`${col} like ${pattern} escape '\\'`;
    parts.push(
      sql`(${like(clients.name)} or ${like(clients.legalName)} or ${like(clients.city)} or ${like(clients.phone)})`,
    );
  }
  if (opts.status !== "all") parts.push(sql`${clients.status} = ${opts.status}`);
  return parts.length ? and(...parts) : undefined;
}

const SORT_COLUMNS = {
  name: clients.name,
  city: clients.city,
  createdAt: clients.createdAt,
  status: clients.status,
} as const;

export function buildClientsOrder(sort: { key: string; dir: "asc" | "desc" }): SQL[] {
  const col = SORT_COLUMNS[sort.key as keyof typeof SORT_COLUMNS] ?? clients.name;
  return [sort.dir === "desc" ? desc(col) : asc(col), asc(clients.id)];
}
