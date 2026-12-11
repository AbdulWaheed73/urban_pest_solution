import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import {
  clientVisitExplanation,
  confirmationChipLabel,
  formatMonth,
  groupByDateKey,
  latestConfirmation,
  monthRange,
  parseClientStatusFilter,
  reduceConfirmation,
  shiftMonth,
  visitTimeRange,
} from "../client-visits";
import { buildClientStatusWhere } from "../client-visits-query";
import { parseClientRange } from "../client-visits-http";
import { confirmVisitSchema } from "../schemas/client-visits";

const dialect = new SQLiteSyncDialect();

describe("confirmation reducer", () => {
  it("is none without rows", () => {
    expect(latestConfirmation([])).toBe("none");
    expect(reduceConfirmation([])).toBe("none");
  });
  it("latest answer wins regardless of input order", () => {
    const rows = [
      { id: "a", action: "dispute", createdAt: 100 },
      { id: "b", action: "confirm", createdAt: 200 },
    ];
    expect(reduceConfirmation(rows)).toBe("confirmed");
    expect(reduceConfirmation([...rows].reverse())).toBe("confirmed");
    expect(reduceConfirmation([{ id: "a", action: "confirm", createdAt: 1 }, { id: "b", action: "dispute", createdAt: 2 }])).toBe("disputed");
  });
  it("breaks ties by id", () => {
    expect(reduceConfirmation([{ id: "a", action: "confirm", createdAt: 5 }, { id: "b", action: "dispute", createdAt: 5 }])).toBe("disputed");
  });
});

describe("status filter", () => {
  it("parses and defaults to all", () => {
    expect(parseClientStatusFilter("disputed")).toBe("disputed");
    expect(parseClientStatusFilter("x")).toBe("all");
    expect(parseClientStatusFilter(null)).toBe("all");
  });
  it("renders SQL per filter and none for all", () => {
    expect(buildClientStatusWhere("all")).toBeNull();
    const needs = dialect.sqlToQuery(buildClientStatusWhere("needs_confirmation")!).sql;
    expect(needs).toContain(`"visits"."status" <> 'open'`);
    expect(needs).toContain("is null");
    expect(dialect.sqlToQuery(buildClientStatusWhere("confirmed")!).sql).toContain(`= 'confirm'`);
    expect(dialect.sqlToQuery(buildClientStatusWhere("disputed")!).sql).toContain(`= 'dispute'`);
  });
});

describe("copy", () => {
  it("chip labels", () => {
    expect(confirmationChipLabel("none", false)).toBe("Please confirm");
    expect(confirmationChipLabel("confirmed", false)).toBe("Confirmed");
    expect(confirmationChipLabel("disputed", false)).toBe("Disputed");
    expect(confirmationChipLabel("none", true)).toBeNull();
  });
  it("explanations avoid jargon", () => {
    expect(clientVisitExplanation("flagged")).toMatch(/double-checking/);
    expect(clientVisitExplanation("verified")).toBeNull();
  });
  it("time ranges", () => {
    const a = Date.UTC(2026, 10, 28, 5, 14);
    const b = Date.UTC(2026, 10, 28, 7, 30);
    expect(visitTimeRange(a, b, false)).toBe("10:14 AM – 12:30 PM");
    expect(visitTimeRange(a, null, true)).toBe("10:14 AM – on site");
    expect(visitTimeRange(a, null, false)).toBe("10:14 AM");
    expect(visitTimeRange(null, null, false)).toBe("—");
  });
});

describe("grouping and months", () => {
  it("groups consecutive dates, keeping order", () => {
    const g = groupByDateKey([{ date: "2026-11-28", n: 1 }, { date: "2026-11-28", n: 2 }, { date: "2026-11-27", n: 3 }]);
    expect(g.map((x) => [x.date, x.items.length])).toEqual([["2026-11-28", 2], ["2026-11-27", 1]]);
    expect(groupByDateKey([])).toEqual([]);
  });
  it("resolves month ranges", () => {
    expect(monthRange("2026-02", "2026-11-28")).toEqual({ month: "2026-02", from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("bad", "2026-11-28").month).toBe("2026-11");
    expect(monthRange(null, "2026-11-28").to).toBe("2026-11-30");
  });
  it("shifts across years", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(formatMonth("2026-11")).toBe("November 2026");
  });
});

describe("query parsing and validation", () => {
  it("drops malformed filters", () => {
    expect(parseClientRange(new URLSearchParams("from=2026-11-01&to=nope&siteId=x"))).toEqual({ from: "2026-11-01", to: undefined, siteId: undefined });
  });
  it("dispute requires a note, confirm does not", () => {
    expect(confirmVisitSchema.safeParse({ action: "confirm" }).success).toBe(true);
    expect(confirmVisitSchema.safeParse({ action: "dispute" }).success).toBe(false);
    expect(confirmVisitSchema.safeParse({ action: "dispute", note: "   " }).success).toBe(false);
    expect(confirmVisitSchema.safeParse({ action: "dispute", note: "x".repeat(501) }).success).toBe(false);
    expect(confirmVisitSchema.safeParse({ action: "dispute", note: "no show" }).success).toBe(true);
  });
});
