import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { buildClientsOrder, buildClientsWhere, escapeLike, parseStatusFilter } from "../clients-query";
import { parseListParams } from "../http";
import { detectImageType } from "../images";
import { CLIENT_LIST_SORT_KEYS } from "../schemas/clients";

const dialect = new SQLiteSyncDialect();
const render = (q: Parameters<typeof dialect.sqlToQuery>[0]) => dialect.sqlToQuery(q);

describe("parseStatusFilter", () => {
  it("defaults to all", () => {
    expect(parseStatusFilter(null)).toBe("all");
    expect(parseStatusFilter("")).toBe("all");
    expect(parseStatusFilter("bogus")).toBe("all");
  });
  it("accepts active and inactive", () => {
    expect(parseStatusFilter("active")).toBe("active");
    expect(parseStatusFilter("inactive")).toBe("inactive");
  });
});

describe("escapeLike", () => {
  it("escapes wildcards and backslashes", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
    expect(escapeLike("plain")).toBe("plain");
  });
});

describe("buildClientsWhere", () => {
  it("is undefined with no filters", () => {
    expect(buildClientsWhere({ q: "  ", status: "all" })).toBeUndefined();
  });
  it("searches name, legal name, city and phone with a bound, escaped pattern", () => {
    const where = buildClientsWhere({ q: "ac_me", status: "all" });
    expect(where).toBeDefined();
    const { sql, params } = render(where!);
    for (const col of ["name", "legal_name", "city", "phone"]) expect(sql).toContain(`"clients"."${col}" like`);
    expect(sql).toContain("escape");
    expect(params).toEqual(["%ac\\_me%", "%ac\\_me%", "%ac\\_me%", "%ac\\_me%"]);
  });
  it("never interpolates user input into the SQL text", () => {
    const { sql } = render(buildClientsWhere({ q: "'; drop table clients;--", status: "all" })!);
    expect(sql).not.toContain("drop table");
  });
  it("filters by status", () => {
    const { sql, params } = render(buildClientsWhere({ q: "", status: "inactive" })!);
    expect(sql).toContain('"clients"."status" =');
    expect(params).toEqual(["inactive"]);
  });
  it("combines search and status with AND", () => {
    const { sql, params } = render(buildClientsWhere({ q: "x", status: "active" })!);
    expect(sql).toContain(" and ");
    expect(params.at(-1)).toBe("active");
  });
});

describe("buildClientsOrder + parseListParams", () => {
  const opts = { sortKeys: CLIENT_LIST_SORT_KEYS, defaultSort: "name" };
  it("defaults to name ascending", () => {
    const p = parseListParams(new URLSearchParams(), opts);
    expect(p.sort).toEqual({ key: "name", dir: "asc" });
    expect(render(buildClientsOrder(p.sort)[0] as never).sql).toContain('"clients"."name" asc');
  });
  it("accepts -createdAt and rejects unknown keys", () => {
    const p = parseListParams(new URLSearchParams("sort=-createdAt"), opts);
    expect(p.sort).toEqual({ key: "createdAt", dir: "desc" });
    const bad = parseListParams(new URLSearchParams("sort=password"), opts);
    expect(bad.sort.key).toBe("name");
  });
  it("clamps page size", () => {
    expect(parseListParams(new URLSearchParams("pageSize=9999&page=0"), opts)).toMatchObject({ page: 1, pageSize: 100 });
  });
});

describe("detectImageType", () => {
  const pad = (head: number[], len = 32) => Uint8Array.from([...head, ...new Array(Math.max(0, len - head.length)).fill(0)]);
  it("detects PNG", () => {
    expect(detectImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toEqual({ mime: "image/png", ext: "png" });
  });
  it("detects JPEG", () => {
    expect(detectImageType(pad([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ mime: "image/jpeg", ext: "jpg" });
  });
  it("detects WEBP", () => {
    const b = pad([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
    expect(detectImageType(b)).toEqual({ mime: "image/webp", ext: "webp" });
  });
  it("rejects RIFF that is not WEBP (e.g. WAV)", () => {
    expect(detectImageType(pad([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45]))).toBeNull();
  });
  it("rejects GIF, SVG text, truncated and empty input", () => {
    expect(detectImageType(new TextEncoder().encode("GIF89a......"))).toBeNull();
    expect(detectImageType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(detectImageType(Uint8Array.from([0x89, 0x50]))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});
