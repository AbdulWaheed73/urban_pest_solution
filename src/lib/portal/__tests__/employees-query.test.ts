import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { buildEmployeesOrder, buildEmployeesWhere, parseEmployeeStatusFilter } from "../employees-query";
import { parseListParams } from "../http";
import { EMPLOYEE_LIST_SORT_KEYS } from "../schemas/employees";

const dialect = new SQLiteSyncDialect();
const render = (q: Parameters<typeof dialect.sqlToQuery>[0]) => dialect.sqlToQuery(q);

describe("parseEmployeeStatusFilter", () => {
  it("defaults to all and accepts active/inactive", () => {
    expect(parseEmployeeStatusFilter(null)).toBe("all");
    expect(parseEmployeeStatusFilter("bogus")).toBe("all");
    expect(parseEmployeeStatusFilter("active")).toBe("active");
    expect(parseEmployeeStatusFilter("inactive")).toBe("inactive");
  });
});

describe("buildEmployeesWhere", () => {
  it("is undefined with no filters", () => {
    expect(buildEmployeesWhere({ q: "  ", status: "all" })).toBeUndefined();
  });
  it("searches name, phone, cnic and designation with a bound, escaped pattern", () => {
    const { sql, params } = render(buildEmployeesWhere({ q: "ali_%", status: "all" })!);
    for (const col of ["full_name", "phone", "cnic", "designation"]) {
      expect(sql).toContain(`"employees"."${col}" like`);
    }
    expect(sql).toContain("escape");
    // fullName, phone, cnic, cnic without dashes (so "3520212345" finds "35202-1234567-1"), designation
    expect(sql).toContain("replace(");
    expect(params).toEqual(Array(5).fill("%ali\\_\\%%"));
  });
  it("never interpolates user input into the SQL text", () => {
    const { sql } = render(buildEmployeesWhere({ q: "'; drop table employees;--", status: "all" })!);
    expect(sql).not.toContain("drop table");
  });
  it("filters by status and combines with search", () => {
    const { sql, params } = render(buildEmployeesWhere({ q: "x", status: "inactive" })!);
    expect(sql).toContain('"employees"."status" =');
    expect(sql).toContain(" and ");
    expect(params.at(-1)).toBe("inactive");
  });
});

describe("buildEmployeesOrder", () => {
  it("maps every sort key and tie-breaks on id", () => {
    for (const key of EMPLOYEE_LIST_SORT_KEYS) {
      const parts = buildEmployeesOrder({ key, dir: "asc" });
      expect(parts).toHaveLength(2);
    }
  });
  it("honours direction", () => {
    const [first] = buildEmployeesOrder({ key: "baseSalary", dir: "desc" });
    const { sql } = render(first);
    expect(sql).toContain('"employees"."base_salary"');
    expect(sql).toContain("desc");
  });
  it("falls back to full name for unknown keys", () => {
    const { sql } = render(buildEmployeesOrder({ key: "hax", dir: "asc" })[0]);
    expect(sql).toContain('"employees"."full_name"');
  });
});

describe("employee list params", () => {
  const sp = (s: string) => new URLSearchParams(s);
  const opts = { sortKeys: EMPLOYEE_LIST_SORT_KEYS, defaultSort: "fullName" };
  it("defaults to fullName ascending", () => {
    expect(parseListParams(sp(""), opts).sort).toEqual({ key: "fullName", dir: "asc" });
  });
  it("parses descending and ignores unknown keys", () => {
    expect(parseListParams(sp("sort=-baseSalary"), opts).sort).toEqual({ key: "baseSalary", dir: "desc" });
    expect(parseListParams(sp("sort=password"), opts).sort).toEqual({ key: "fullName", dir: "asc" });
  });
});
