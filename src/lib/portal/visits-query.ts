import { and, sql, type SQL } from "drizzle-orm";
import { addDays } from "./dates";
import { escapeLike } from "./clients-query";

export const VISIT_LIST_SORT_KEYS = ["date", "employee", "client", "site", "verification", "duration"] as const;
export type VerificationFilter = "verified" | "flagged" | "rejected" | "all";
export type VisitStatusFilter = "open" | "closed" | "auto_closed" | "all";

export function parseVerificationFilter(raw: string | null | undefined): VerificationFilter {
  return raw === "verified" || raw === "flagged" || raw === "rejected" ? raw : "all";
}

export function parseVisitStatusFilter(raw: string | null | undefined): VisitStatusFilter {
  return raw === "open" || raw === "closed" || raw === "auto_closed" ? raw : "all";
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const DEFAULT_RANGE_DAYS = 30;

/** Resolves the inclusive date range; missing/invalid bounds default to the last 30 days ending `today`. */
export function resolveDateRange(
  from: string | null | undefined,
  to: string | null | undefined,
  today: string,
): { from: string; to: string } {
  const end = to && ISO.test(to) ? to : today;
  const start = from && ISO.test(from) ? from : addDays(end, -(DEFAULT_RANGE_DAYS - 1));
  return start <= end ? { from: start, to: end } : { from: end, to: start };
}

export interface VisitsFilter {
  q?: string;
  employeeId?: string;
  clientId?: string;
  siteId?: string;
  verification?: VerificationFilter;
  status?: VisitStatusFilter;
  from: string;
  to: string;
}

// Hand-qualified column refs: the list query joins several tables.
const V = (c: string) => sql.raw(`"visits"."${c}"`);

/** WHERE clause shared by the list, the count and the summary. */
export function buildVisitsWhere(f: VisitsFilter): SQL {
  const parts: SQL[] = [sql`${V("date")} >= ${f.from}`, sql`${V("date")} <= ${f.to}`];
  if (f.employeeId) parts.push(sql`${V("employee_id")} = ${f.employeeId}`);
  if (f.siteId) parts.push(sql`${V("site_id")} = ${f.siteId}`);
  if (f.clientId) parts.push(sql`"sites"."client_id" = ${f.clientId}`);
  if (f.verification && f.verification !== "all") parts.push(sql`${V("verification")} = ${f.verification}`);
  if (f.status && f.status !== "all") parts.push(sql`${V("status")} = ${f.status}`);
  const q = f.q?.trim();
  if (q) {
    const p = `%${escapeLike(q)}%`;
    parts.push(
      sql`("employees"."full_name" like ${p} escape '\\' or "sites"."name" like ${p} escape '\\' or "clients"."name" like ${p} escape '\\')`,
    );
  }
  return and(...parts) as SQL;
}

const SEVERITY_CASE = `CASE "visits"."verification" WHEN 'flagged' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END`;

const SORT_EXPR: Record<string, string> = {
  employee: `"employees"."full_name"`,
  client: `"clients"."name"`,
  site: `"sites"."name"`,
  duration: `"visits"."duration_min"`,
  verification: `CASE "visits"."verification" WHEN 'rejected' THEN 0 WHEN 'flagged' THEN 1 ELSE 2 END`,
};

/** `priority` (default) = flagged, then rejected, then verified; newest first within each group. */
export function buildVisitsOrder(sort: { key: string; dir: "asc" | "desc" }): SQL {
  const dir = sort.dir === "asc" ? "ASC" : "DESC";
  if (sort.key === "date") return sql.raw(`"visits"."date" ${dir}, "visits"."created_at" ${dir}, "visits"."id" ASC`);
  const expr = SORT_EXPR[sort.key];
  if (expr) return sql.raw(`${expr} ${dir}, "visits"."date" DESC, "visits"."created_at" DESC, "visits"."id" ASC`);
  return sql.raw(`${SEVERITY_CASE}, "visits"."date" DESC, "visits"."created_at" DESC, "visits"."id" ASC`);
}
