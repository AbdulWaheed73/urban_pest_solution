import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { parseListParams } from "../http";
import {
  VISIT_LIST_SORT_KEYS,
  buildVisitsOrder,
  buildVisitsWhere,
  parseVerificationFilter,
  parseVisitStatusFilter,
  resolveDateRange,
} from "../visits-query";

const dialect = new SQLiteSyncDialect();
const render = (q: Parameters<typeof dialect.sqlToQuery>[0]) => dialect.sqlToQuery(q);

describe("filter parsers", () => {
  it("default to all", () => {
    expect(parseVerificationFilter(null)).toBe("all");
    expect(parseVerificationFilter("nope")).toBe("all");
    expect(parseVisitStatusFilter("")).toBe("all");
  });
  it("accept valid values", () => {
    expect(parseVerificationFilter("flagged")).toBe("flagged");
    expect(parseVisitStatusFilter("auto_closed")).toBe("auto_closed");
  });
});

describe("resolveDateRange", () => {
  it("defaults to the last 30 days ending today", () => {
    expect(resolveDateRange(null, null, "2026-11-28")).toEqual({ from: "2026-10-30", to: "2026-11-28" });
  });
  it("keeps valid bounds and ignores invalid ones", () => {
    expect(resolveDateRange("2026-11-01", "2026-11-10", "2026-11-28")).toEqual({ from: "2026-11-01", to: "2026-11-10" });
    expect(resolveDateRange("garbage", "2026-11-10", "2026-11-28")).toEqual({ from: "2026-10-12", to: "2026-11-10" });
  });
  it("swaps inverted bounds", () => {
    expect(resolveDateRange("2026-11-10", "2026-11-01", "2026-11-28")).toEqual({ from: "2026-11-01", to: "2026-11-10" });
  });
});

describe("buildVisitsWhere", () => {
  const range = { from: "2026-11-01", to: "2026-11-30" };
  it("always bounds the date", () => {
    const { sql, params } = render(buildVisitsWhere(range));
    expect(sql).toContain(`"visits"."date" >= ?`);
    expect(sql).toContain(`"visits"."date" <= ?`);
    expect(params).toEqual(["2026-11-01", "2026-11-30"]);
  });
  it("adds id, verification and status filters; 'all' adds none", () => {
    const { sql, params } = render(
      buildVisitsWhere({ ...range, employeeId: "e1", clientId: "c1", siteId: "s1", verification: "flagged", status: "open" }),
    );
    expect(sql).toContain(`"visits"."employee_id" = ?`);
    expect(sql).toContain(`"sites"."client_id" = ?`);
    expect(sql).toContain(`"visits"."site_id" = ?`);
    expect(sql).toContain(`"visits"."verification" = ?`);
    expect(sql).toContain(`"visits"."status" = ?`);
    expect(params).toEqual([...Object.values(range), "e1", "s1", "c1", "flagged", "open"]);
    const all = render(buildVisitsWhere({ ...range, verification: "all", status: "all" }));
    expect(all.sql).not.toContain("verification");
  });
  it("searches employee, site and client names with escaped wildcards", () => {
    const { sql, params } = render(buildVisitsWhere({ ...range, q: "50%_x" }));
    expect(sql).toContain(`"employees"."full_name" like ?`);
    expect(sql).toContain(`"sites"."name" like ?`);
    expect(sql).toContain(`"clients"."name" like ?`);
    expect(params.slice(2)).toEqual(["%50\\%\\_x%", "%50\\%\\_x%", "%50\\%\\_x%"]);
  });
});

describe("buildVisitsOrder", () => {
  it("default priority puts flagged first, then rejected, then newest", () => {
    const { sql } = render(buildVisitsOrder({ key: "priority", dir: "asc" }));
    expect(sql).toBe(
      `CASE "visits"."verification" WHEN 'flagged' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END, "visits"."date" DESC, "visits"."created_at" DESC, "visits"."id" ASC`,
    );
  });
  it("is the default when no sort param is sent", () => {
    const sp = new URLSearchParams();
    const { sort } = parseListParams(sp, { sortKeys: VISIT_LIST_SORT_KEYS, defaultSort: "priority" });
    expect(sort.key).toBe("priority");
  });
  it("sorts by date in the requested direction", () => {
    expect(render(buildVisitsOrder({ key: "date", dir: "asc" })).sql).toMatch(/^"visits"."date" ASC/);
    expect(render(buildVisitsOrder({ key: "date", dir: "desc" })).sql).toMatch(/^"visits"."date" DESC/);
  });
  it("maps every sort key and never interpolates unknown keys", () => {
    for (const key of VISIT_LIST_SORT_KEYS) {
      expect(render(buildVisitsOrder({ key, dir: "asc" })).sql).toContain(`"visits"."id" ASC`);
    }
    expect(render(buildVisitsOrder({ key: `x"; drop table visits;--`, dir: "asc" })).sql).not.toContain("drop");
  });
});
