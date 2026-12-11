import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { buildSitesOrder } from "../sites-query";

describe("buildSitesOrder", () => {
  it("orders active first, then name, then id", () => {
    const order = buildSitesOrder();
    expect(order).toHaveLength(3);
    const dialect = new SQLiteSyncDialect();
    const text = order.map((o) => dialect.sqlToQuery(o).sql);
    expect(text[0]).toMatch(/is_active.*desc/);
    expect(text[1]).toMatch(/name.*asc/);
    expect(text[2]).toMatch(/id.*asc/);
  });
});
