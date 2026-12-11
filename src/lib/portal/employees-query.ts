import { and, asc, desc, sql, type SQL } from "drizzle-orm";
import { escapeLike } from "./clients-query";
import { employees } from "./schema/employees";
import type { EmployeeStatusFilter } from "./schemas/employees";

export function parseEmployeeStatusFilter(raw: string | null | undefined): EmployeeStatusFilter {
  return raw === "active" || raw === "inactive" ? raw : "all";
}

/** WHERE clause for the employees list: text search over name/phone/CNIC/designation + status filter. */
export function buildEmployeesWhere(opts: { q: string; status: EmployeeStatusFilter }): SQL | undefined {
  const parts: SQL[] = [];
  const q = opts.q.trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    const like = (col: unknown) => sql`${col} like ${pattern} escape '\\'`;
    parts.push(
      sql`(${like(employees.fullName)} or ${like(employees.phone)} or ${like(employees.cnic)} or ${like(sql`replace(${employees.cnic}, '-', '')`)} or ${like(employees.designation)})`,
    );
  }
  if (opts.status !== "all") parts.push(sql`${employees.status} = ${opts.status}`);
  return parts.length ? and(...parts) : undefined;
}

const SORT_COLUMNS = {
  fullName: employees.fullName,
  designation: employees.designation,
  joinedOn: employees.joinedOn,
  baseSalary: employees.baseSalary,
  status: employees.status,
  createdAt: employees.createdAt,
} as const;

export function buildEmployeesOrder(sort: { key: string; dir: "asc" | "desc" }): SQL[] {
  const col = SORT_COLUMNS[sort.key as keyof typeof SORT_COLUMNS] ?? employees.fullName;
  return [sort.dir === "desc" ? desc(col) : asc(col), asc(employees.id)];
}
