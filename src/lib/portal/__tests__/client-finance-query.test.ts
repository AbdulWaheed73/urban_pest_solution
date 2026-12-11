import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { buildReceivablesOrder, buildReceivablesWhere, parseReceivablesFilter } from "../client-finance-query";
import { parseListParams } from "../http";
import { RECEIVABLES_SORT_KEYS } from "../schemas/finance";

const dialect = new SQLiteSyncDialect();
const render = (q: Parameters<typeof dialect.sqlToQuery>[0]) => dialect.sqlToQuery(q);

describe("parseReceivablesFilter", () => {
  it("defaults to all and accepts the two filters", () => {
    expect(parseReceivablesFilter(null)).toBe("all");
    expect(parseReceivablesFilter("nope")).toBe("all");
    expect(parseReceivablesFilter("overdue")).toBe("overdue");
    expect(parseReceivablesFilter("outstanding")).toBe("outstanding");
  });
});

describe("buildReceivablesWhere", () => {
  it("always restricts to active clients", () => {
    const { sql, params } = render(buildReceivablesWhere({ q: "", filter: "all" }));
    expect(sql).toContain(`"clients"."status" = 'active'`);
    expect(sql).not.toContain("like");
    expect(params).toEqual([]);
  });
  it("binds an escaped search pattern for name and city", () => {
    const { sql, params } = render(buildReceivablesWhere({ q: "a_b", filter: "all" }));
    expect(sql).toContain(`"clients"."name" like`);
    expect(sql).toContain(`"clients"."city" like`);
    expect(params).toEqual(["%a\\_b%", "%a\\_b%"]);
  });
  it("overdue filter counts overdue schedules; outstanding compares due and paid", () => {
    expect(render(buildReceivablesWhere({ q: "", filter: "overdue" })).sql).toContain("s.status = 'overdue'");
    const outstanding = render(buildReceivablesWhere({ q: "", filter: "outstanding" })).sql;
    expect(outstanding).toContain("client_payments");
    expect(outstanding).toContain("> 0");
  });
});

describe("buildReceivablesOrder", () => {
  it("is stable with a name/id tiebreak and falls back to name for unknown keys", () => {
    const sql = (s: { key: string; dir: "asc" | "desc" }) => buildReceivablesOrder(s).map((o) => render(o).sql);
    expect(sql({ key: "bogus", dir: "asc" })).toEqual([`"clients"."name" asc`, `"clients"."id" asc`]);
    expect(sql({ key: "outstanding", dir: "desc" })[0]).toContain("desc");
    expect(sql({ key: "overdueAmount", dir: "desc" })[0]).toContain("desc");
  });
  it("puts clients with no next due date last in either direction", () => {
    for (const dir of ["asc", "desc"] as const) {
      const parts = buildReceivablesOrder({ key: "nextDueDate", dir }).map((o) => render(o).sql);
      expect(parts[0]).toContain("is null");
      expect(parts[0]).toContain("asc");
    }
  });
});

describe("receivables list params", () => {
  const opts = { sortKeys: RECEIVABLES_SORT_KEYS, defaultSort: "-outstanding" };
  it("defaults to -outstanding and rejects unknown sort keys", () => {
    expect(parseListParams(new URLSearchParams(), opts).sort).toEqual({ key: "outstanding", dir: "desc" });
    expect(parseListParams(new URLSearchParams("sort=password"), opts).sort).toEqual({ key: "outstanding", dir: "desc" });
    expect(parseListParams(new URLSearchParams("sort=nextDueDate"), opts).sort).toEqual({ key: "nextDueDate", dir: "asc" });
  });
});
