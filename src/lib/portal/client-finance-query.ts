import { and, asc, desc, sql, type SQL } from "drizzle-orm";
import { escapeLike } from "./clients-query";
import { clients } from "./schema/clients";
import type { ReceivablesFilter } from "./schemas/finance";

/**
 * Per-client aggregates as correlated scalar subqueries over `clients`, so they can be selected,
 * filtered and ordered without a join that multiplies rows. Table names are static identifiers.
 */
/**
 * Drizzle drops the table qualifier from column refs in single-table selects, which would make
 * `s.client_id = "id"` bind to the subquery's own id. Fully qualify the outer reference by hand.
 */
const CLIENT_ID = sql.raw('"clients"."id"');

const paidOf = (scheduleIdCol: string) =>
  `coalesce((select sum(p.amount) from client_payments p where p.schedule_id = ${scheduleIdCol}), 0)`;

export const receivableExpr = {
  totalDue: sql<number>`coalesce((select sum(s.amount) from client_payment_schedules s where s.client_id = ${CLIENT_ID}), 0)`,
  totalPaid: sql<number>`coalesce((select sum(p.amount) from client_payments p where p.client_id = ${CLIENT_ID}), 0)`,
  /** Unpaid remainder of overdue schedules. */
  overdueAmount: sql<number>`coalesce((select sum(max(0, s.amount - ${sql.raw(paidOf("s.id"))})) from client_payment_schedules s where s.client_id = ${CLIENT_ID} and s.status = 'overdue'), 0)`,
  overdueCount: sql<number>`(select count(*) from client_payment_schedules s where s.client_id = ${CLIENT_ID} and s.status = 'overdue')`,
  nextDueDate: sql<string | null>`(select min(s.due_date) from client_payment_schedules s where s.client_id = ${CLIENT_ID} and s.status in ('scheduled', 'partial'))`,
};

const outstandingExpr = sql`max(0, ${receivableExpr.totalDue} - ${receivableExpr.totalPaid})`;

/** Active clients only, optional name/city search, optional overdue/outstanding filter. */
export function buildReceivablesWhere(opts: { q: string; filter: ReceivablesFilter }): SQL {
  const parts: SQL[] = [sql`${clients.status} = 'active'`];
  const q = opts.q.trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    parts.push(
      sql`(${clients.name} like ${pattern} escape '\\' or ${clients.city} like ${pattern} escape '\\')`,
    );
  }
  if (opts.filter === "overdue") parts.push(sql`${receivableExpr.overdueCount} > 0`);
  if (opts.filter === "outstanding") parts.push(sql`${receivableExpr.totalDue} - ${receivableExpr.totalPaid} > 0`);
  return and(...parts) as SQL;
}

export function parseReceivablesFilter(raw: string | null | undefined): ReceivablesFilter {
  return raw === "overdue" || raw === "outstanding" ? raw : "all";
}

export function buildReceivablesOrder(sort: { key: string; dir: "asc" | "desc" }): SQL[] {
  const dir = sort.dir === "desc" ? desc : asc;
  switch (sort.key) {
    case "outstanding":
      return [dir(outstandingExpr), asc(clients.name), asc(clients.id)];
    case "overdueAmount":
      return [dir(receivableExpr.overdueAmount), asc(clients.name), asc(clients.id)];
    case "nextDueDate":
      // Clients with nothing coming up always sort last, whichever direction.
      return [asc(sql`${receivableExpr.nextDueDate} is null`), dir(receivableExpr.nextDueDate), asc(clients.name), asc(clients.id)];
    default:
      return [dir(clients.name), asc(clients.id)];
  }
}

export { outstandingExpr };
