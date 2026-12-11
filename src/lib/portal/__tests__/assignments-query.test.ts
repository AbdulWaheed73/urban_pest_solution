import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { buildAssignmentsOrder, buildAssignmentsWhere } from "../assignments-query";
import { ASSIGNMENT_LIST_SORT_KEYS } from "../schemas/assignments";

const dialect = new SQLiteSyncDialect();
const render = (q: Parameters<typeof dialect.sqlToQuery>[0]) => dialect.sqlToQuery(q);
const D = "2026-06-15";

describe("buildAssignmentsWhere status", () => {
  it("is undefined for status all with no other filters", () => {
    expect(buildAssignmentsWhere({ q: " ", status: "all", date: D })).toBeUndefined();
  });
  it("active: enabled, started, not yet ended (inclusive)", () => {
    const { sql, params } = render(buildAssignmentsWhere({ q: "", status: "active", date: D })!);
    expect(sql).toContain('"assignments"."is_active" = 1');
    expect(sql).toContain('"assignments"."start_date" <=');
    expect(sql).toContain('"assignments"."end_date" is null or "assignments"."end_date" >=');
    expect(params).toEqual([D, D]);
  });
  it("upcoming starts after the date; ended finished before it; inactive is disabled", () => {
    expect(render(buildAssignmentsWhere({ q: "", status: "upcoming", date: D })!).sql).toContain('"start_date" >');
    const ended = render(buildAssignmentsWhere({ q: "", status: "ended", date: D })!);
    expect(ended.sql).toContain('"end_date" is not null');
    expect(ended.sql).toContain('"end_date" <');
    expect(render(buildAssignmentsWhere({ q: "", status: "inactive", date: D })!).sql).toContain('"is_active" = 0');
  });
});

describe("buildAssignmentsWhere filters", () => {
  it("searches employee, site and client names with an escaped bound pattern", () => {
    const { sql, params } = render(buildAssignmentsWhere({ q: "a_%", status: "all", date: D })!);
    for (const col of ['"employees"."full_name"', '"sites"."name"', '"clients"."name"']) {
      expect(sql).toContain(`${col} like`);
    }
    expect(sql).toContain("escape");
    expect(params).toEqual(Array(3).fill("%a\\_\\%%"));
  });
  it("never interpolates user input", () => {
    const { sql } = render(buildAssignmentsWhere({ q: "'; drop table assignments;--", status: "all", date: D })!);
    expect(sql).not.toContain("drop table");
  });
  it("scopes by client, employee and site ids", () => {
    const { sql, params } = render(
      buildAssignmentsWhere({ q: "", status: "all", date: D, clientId: "c1", employeeId: "e1", siteId: "s1" })!,
    );
    expect(sql).toContain('"sites"."client_id" =');
    expect(sql).toContain('"assignments"."employee_id" =');
    expect(sql).toContain('"assignments"."site_id" =');
    expect(params).toEqual(["c1", "e1", "s1"]);
  });
});

describe("buildAssignmentsOrder", () => {
  it("maps every sort key and tie-breaks on id", () => {
    for (const key of ASSIGNMENT_LIST_SORT_KEYS) expect(buildAssignmentsOrder({ key, dir: "asc" })).toHaveLength(2);
  });
  it("honours direction and falls back to employee name", () => {
    expect(render(buildAssignmentsOrder({ key: "startDate", dir: "desc" })[0]).sql).toContain("desc");
    expect(render(buildAssignmentsOrder({ key: "nope", dir: "asc" })[0]).sql).toContain('"employees"."full_name"');
  });
});
