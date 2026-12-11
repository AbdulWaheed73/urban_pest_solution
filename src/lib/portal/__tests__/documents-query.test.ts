import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import {
  buildDocumentsOrder,
  buildDocumentsWhere,
  canReadDocument,
  contentDisposition,
  defaultDocumentTitle,
  detectDocumentType,
  documentR2Key,
} from "../documents-query";
import { DOCX_MIME, XLSX_MIME } from "../schemas/documents";
import { formatBytes } from "../format";

const dialect = new SQLiteSyncDialect();
const render = (q: Parameters<typeof dialect.sqlToQuery>[0]) => dialect.sqlToQuery(q);

const pdf = new TextEncoder().encode("%PDF-1.4\n1 0 obj");
const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const text = new TextEncoder().encode("hello world, not a docx");

describe("detectDocumentType", () => {
  it("detects pdf regardless of declared mime", () => {
    expect(detectDocumentType(pdf, "text/plain")).toEqual({ mime: "application/pdf", ext: "pdf", kind: "pdf" });
  });
  it("detects images via magic bytes", () => {
    expect(detectDocumentType(png, "")?.kind).toBe("image");
    expect(detectDocumentType(jpeg, "application/pdf")?.mime).toBe("image/jpeg");
  });
  it("accepts a ZIP only with the matching OpenXML mime", () => {
    expect(detectDocumentType(zip, DOCX_MIME)).toMatchObject({ ext: "docx", kind: "word" });
    expect(detectDocumentType(zip, XLSX_MIME)).toMatchObject({ ext: "xlsx", kind: "excel" });
    expect(detectDocumentType(zip, `${DOCX_MIME}; charset=binary`)?.ext).toBe("docx");
  });
  it("rejects a bare ZIP or ZIP with another declared mime", () => {
    expect(detectDocumentType(zip, "application/zip")).toBeNull();
    expect(detectDocumentType(zip, "")).toBeNull();
  });
  it("rejects text posing as docx", () => {
    expect(detectDocumentType(text, DOCX_MIME)).toBeNull();
    expect(detectDocumentType(new Uint8Array(), DOCX_MIME)).toBeNull();
  });
});

describe("documentR2Key / titles / disposition", () => {
  it("builds the R2 key", () => {
    expect(documentR2Key("client", "c1", "d1", "pdf")).toBe("documents/client/c1/d1.pdf");
  });
  it("defaults the title to the file name without extension", () => {
    expect(defaultDocumentTitle("Contract 2026.pdf")).toBe("Contract 2026");
    expect(defaultDocumentTitle("noext")).toBe("noext");
  });
  it("encodes content-disposition with filename*", () => {
    const h = contentDisposition('Rep"ort é', "pdf");
    expect(h).toContain("attachment;");
    expect(h).toContain("filename*=UTF-8''Rep%20ort%20%C3%A9.pdf");
    expect(h).not.toMatch(/filename="[^"]*[^\x20-\x7e]/);
  });
});

describe("buildDocumentsWhere", () => {
  it("matches the owner", () => {
    const { sql, params } = render(buildDocumentsWhere({ ownerType: "client", ownerId: "c1", q: "" }));
    expect(sql).toContain('"owner_type" = ?');
    expect(sql).toContain('"owner_id" = ?');
    expect(params).toEqual(["client", "c1"]);
  });
  it("adds an escaped title search", () => {
    const { sql, params } = render(buildDocumentsWhere({ ownerType: "employee", ownerId: "e1", q: " 50%_ " }));
    expect(sql).toContain("like ? escape");
    expect(params).toContain("%50\\%\\_%");
  });
});

describe("buildDocumentsOrder", () => {
  it("maps keys to columns with an id tiebreak", () => {
    expect(render(buildDocumentsOrder({ key: "title", dir: "asc" })[0]).sql).toContain('"title"');
    expect(render(buildDocumentsOrder({ key: "sizeBytes", dir: "desc" })[0]).sql).toContain('"size_bytes" desc');
    expect(buildDocumentsOrder({ key: "createdAt", dir: "desc" })).toHaveLength(2);
  });
  it("falls back to createdAt for unknown keys (no interpolation)", () => {
    expect(render(buildDocumentsOrder({ key: "x; drop table", dir: "asc" })[0]).sql).toContain('"created_at"');
  });
});

describe("canReadDocument (SPEC section 6)", () => {
  const clientDoc = { ownerType: "client" as const, ownerId: "c1" };
  const empDoc = { ownerType: "employee" as const, ownerId: "e1" };
  it("admin reads all", () => {
    const admin = { role: "admin" as const, clientId: null, employeeId: null };
    expect(canReadDocument(admin, clientDoc)).toBe(true);
    expect(canReadDocument(admin, empDoc)).toBe(true);
  });
  it("client reads only their client's documents", () => {
    const u = { role: "client" as const, clientId: "c1", employeeId: null };
    expect(canReadDocument(u, clientDoc)).toBe(true);
    expect(canReadDocument(u, { ownerType: "client", ownerId: "c2" })).toBe(false);
    expect(canReadDocument(u, { ownerType: "employee", ownerId: "c1" })).toBe(false);
  });
  it("employee reads only their own documents", () => {
    const u = { role: "employee" as const, clientId: null, employeeId: "e1" };
    expect(canReadDocument(u, empDoc)).toBe(true);
    expect(canReadDocument(u, { ownerType: "employee", ownerId: "e2" })).toBe(false);
    expect(canReadDocument(u, clientDoc)).toBe(false);
  });
  it("users without a link read nothing", () => {
    expect(canReadDocument({ role: "client", clientId: null, employeeId: null }, { ownerType: "client", ownerId: "" })).toBe(false);
  });
});

describe("formatBytes", () => {
  it("formats sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(10 * 1024 * 1024)).toBe("10 MB");
  });
});
