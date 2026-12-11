import { describe, expect, it } from "vitest";
import {
  DOCUMENT_LIST_SORT_KEYS,
  DOCUMENT_MAX_BYTES,
  DOCX_MIME,
  XLSX_MIME,
  documentKindFromMime,
  documentOwnerQuerySchema,
  documentUpdateSchema,
} from "../schemas/documents";

const ID = "2f0c3d0e-1c2b-4a5d-9e8f-0a1b2c3d4e5f";

describe("documentUpdateSchema", () => {
  it("trims and requires a title", () => {
    expect(documentUpdateSchema.parse({ title: "  Contract  " })).toEqual({ title: "Contract" });
    expect(documentUpdateSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(documentUpdateSchema.safeParse({ title: "x".repeat(161) }).success).toBe(false);
  });
});

describe("documentOwnerQuerySchema", () => {
  it("accepts client/employee with uuid", () => {
    expect(documentOwnerQuerySchema.safeParse({ ownerType: "client", ownerId: ID }).success).toBe(true);
    expect(documentOwnerQuerySchema.safeParse({ ownerType: "employee", ownerId: ID }).success).toBe(true);
  });
  it("rejects other owners and non-uuid ids", () => {
    expect(documentOwnerQuerySchema.safeParse({ ownerType: "site", ownerId: ID }).success).toBe(false);
    expect(documentOwnerQuerySchema.safeParse({ ownerType: "client", ownerId: "1" }).success).toBe(false);
    expect(documentOwnerQuerySchema.safeParse({ ownerType: null, ownerId: null }).success).toBe(false);
  });
});

describe("constants and kind mapping", () => {
  it("limits", () => {
    expect(DOCUMENT_MAX_BYTES).toBe(10 * 1024 * 1024);
    expect(DOCUMENT_LIST_SORT_KEYS).toEqual(["createdAt", "title", "sizeBytes"]);
  });
  it("maps mime to kind", () => {
    expect(documentKindFromMime("application/pdf")).toBe("pdf");
    expect(documentKindFromMime("image/webp")).toBe("image");
    expect(documentKindFromMime(DOCX_MIME)).toBe("word");
    expect(documentKindFromMime(XLSX_MIME)).toBe("excel");
    expect(documentKindFromMime("text/plain")).toBeNull();
  });
});
