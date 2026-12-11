import { describe, expect, it } from "vitest";
import { z } from "zod";
import { HttpError, handleRoute, listResponse, parseJson, parseListParams } from "../http";

const opts = { sortKeys: ["createdAt", "name"], defaultSort: "-createdAt" } as const;
const params = (s: string) => parseListParams(new URLSearchParams(s), opts);

describe("parseListParams", () => {
  it("applies defaults", () => {
    expect(params("")).toEqual({ page: 1, pageSize: 20, q: "", sort: { key: "createdAt", dir: "desc" } });
  });
  it("clamps page and pageSize", () => {
    expect(params("page=0").page).toBe(1);
    expect(params("page=-3").page).toBe(1);
    expect(params("pageSize=500").pageSize).toBe(100);
    expect(params("pageSize=0").pageSize).toBe(1);
    expect(params("page=abc&pageSize=xyz")).toMatchObject({ page: 1, pageSize: 20 });
  });
  it("falls back to default for invalid sort", () => {
    expect(params("sort=password").sort).toEqual({ key: "createdAt", dir: "desc" });
  });
  it("parses sort direction", () => {
    expect(params("sort=-name").sort).toEqual({ key: "name", dir: "desc" });
    expect(params("sort=name").sort).toEqual({ key: "name", dir: "asc" });
    expect(params("sort=-createdAt").sort.dir).toBe("desc");
  });
  it("trims q", () => {
    expect(params("q=%20abc%20").q).toBe("abc");
  });
});

describe("responses", () => {
  it("parseJson returns 400 with field errors", async () => {
    const req = new Request("http://x", { method: "POST", body: JSON.stringify({ n: "no" }) });
    const r = await parseJson(req, z.object({ n: z.number() }));
    expect("response" in r).toBe(true);
    if ("response" in r) {
      expect(r.response.status).toBe(400);
      const body = (await r.response.json()) as { error: { code: string; fields: Record<string, string[]> } };
      expect(body.error.code).toBe("validation_error");
      expect(body.error.fields.n).toBeDefined();
    }
  });
  it("parseJson returns data when valid", async () => {
    const req = new Request("http://x", { method: "POST", body: JSON.stringify({ n: 1 }) });
    expect(await parseJson(req, z.object({ n: z.number() }))).toEqual({ data: { n: 1 } });
  });
  it("listResponse shape", async () => {
    expect(await listResponse([1], 2, 10, 11).json()).toEqual({ items: [1], page: 2, pageSize: 10, total: 11 });
  });
  it("handleRoute maps HttpError and unknown errors", async () => {
    const e = await handleRoute(() => {
      throw new HttpError(404, "not_found", "Nope");
    })();
    expect(e.status).toBe(404);
    expect(((await e.json()) as { error: unknown }).error).toEqual({ code: "not_found", message: "Nope" });
    const spy = console.error;
    console.error = () => {};
    const u = await handleRoute(() => {
      throw new Error("boom");
    })();
    console.error = spy;
    expect(u.status).toBe(500);
  });
});
