import { describe, expect, it } from "vitest";
import { parseTableState, serializeTableState, toggleSort } from "../table-state";

describe("parseTableState", () => {
  it("defaults", () => {
    expect(parseTableState(new URLSearchParams())).toEqual({ page: 1, pageSize: 20, q: "", sort: null });
  });
  it("parses and clamps", () => {
    const s = parseTableState(new URLSearchParams("page=-3&pageSize=500&q=ali&sort=-name"));
    expect(s).toEqual({ page: 1, pageSize: 100, q: "ali", sort: "-name" });
  });
  it("ignores garbage numbers", () => {
    expect(parseTableState(new URLSearchParams("page=x&pageSize=y")).page).toBe(1);
  });
});

describe("serializeTableState", () => {
  it("omits defaults", () => {
    expect(serializeTableState({ page: 1, pageSize: 20, q: "", sort: null }).toString()).toBe("");
  });
  it("round-trips and preserves other params", () => {
    const base = new URLSearchParams("status=active&page=9");
    const state = { page: 2, pageSize: 50, q: "a b", sort: "-name" };
    const sp = serializeTableState(state, base);
    expect(sp.get("status")).toBe("active");
    expect(parseTableState(sp)).toEqual(state);
  });
});

describe("toggleSort", () => {
  it("cycles asc, desc, none", () => {
    expect(toggleSort(null, "name")).toBe("name");
    expect(toggleSort("name", "name")).toBe("-name");
    expect(toggleSort("-name", "name")).toBeNull();
  });
  it("switching key starts ascending", () => {
    expect(toggleSort("-name", "date")).toBe("date");
  });
});
