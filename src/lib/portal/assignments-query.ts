import { and, asc, desc, sql, type SQL } from "drizzle-orm";
import { escapeLike } from "./clients-query";
import { clients, sites } from "./schema/clients";
import { assignments, employees } from "./schema/employees";
import type { AssignmentStatusFilter } from "./schemas/assignments";

export interface AssignmentsWhereOpts {
  q: string;
  status: AssignmentStatusFilter;
  /** ISO date the status filter is evaluated on. */
  date: string;
  clientId?: string;
  employeeId?: string;
  siteId?: string;
}

/** WHERE for the assignments list. `status` mirrors `assignmentStatus()` evaluated on `date`. */
export function buildAssignmentsWhere(opts: AssignmentsWhereOpts): SQL | undefined {
  const parts: SQL[] = [];
  const q = opts.q.trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    const like = (col: unknown) => sql`${col} like ${pattern} escape '\\'`;
    parts.push(sql`(${like(employees.fullName)} or ${like(sites.name)} or ${like(clients.name)})`);
  }
  if (opts.clientId) parts.push(sql`${sites.clientId} = ${opts.clientId}`);
  if (opts.employeeId) parts.push(sql`${assignments.employeeId} = ${opts.employeeId}`);
  if (opts.siteId) parts.push(sql`${assignments.siteId} = ${opts.siteId}`);

  const d = opts.date;
  switch (opts.status) {
    case "active":
      parts.push(
        sql`(${assignments.isActive} = 1 and ${assignments.startDate} <= ${d} and (${assignments.endDate} is null or ${assignments.endDate} >= ${d}))`,
      );
      break;
    case "upcoming":
      parts.push(sql`(${assignments.isActive} = 1 and ${assignments.startDate} > ${d})`);
      break;
    case "ended":
      parts.push(sql`(${assignments.isActive} = 1 and ${assignments.endDate} is not null and ${assignments.endDate} < ${d})`);
      break;
    case "inactive":
      parts.push(sql`${assignments.isActive} = 0`);
      break;
    case "all":
      break;
  }
  return parts.length ? and(...parts) : undefined;
}

const SORT_COLUMNS = {
  employee: employees.fullName,
  client: clients.name,
  site: sites.name,
  startDate: assignments.startDate,
  endDate: assignments.endDate,
} as const;

export function buildAssignmentsOrder(sort: { key: string; dir: "asc" | "desc" }): SQL[] {
  const col = SORT_COLUMNS[sort.key as keyof typeof SORT_COLUMNS] ?? employees.fullName;
  return [sort.dir === "desc" ? desc(col) : asc(col), asc(assignments.id)];
}
