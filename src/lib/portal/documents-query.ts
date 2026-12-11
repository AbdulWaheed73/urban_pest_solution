import { and, asc, desc, sql, type SQL } from "drizzle-orm";
import { escapeLike } from "./clients-query";
import { detectImageType } from "./images";
import { documents } from "./schema/clients";
import type { DocumentKind, DocumentOwnerType } from "./schemas/documents";

import { DOCX_MIME, XLSX_MIME } from "./schemas/documents";

export { DOCX_MIME, XLSX_MIME, documentKindFromMime } from "./schemas/documents";

export type DocumentType = { mime: string; ext: string; kind: DocumentKind };

const startsWith = (bytes: Uint8Array, sig: number[]) => bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b);

/**
 * Sniffs the real type from magic bytes. docx / xlsx are ZIP containers, so the ZIP signature
 * alone cannot tell them apart from each other: they are accepted only when the declared MIME
 * is the matching OpenXML type (a bare ZIP with another declared type is rejected).
 */
export function detectDocumentType(bytes: Uint8Array, declaredMime: string): DocumentType | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return { mime: "application/pdf", ext: "pdf", kind: "pdf" };
  const image = detectImageType(bytes);
  if (image) return { mime: image.mime, ext: image.ext, kind: "image" };
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    const declared = declaredMime.toLowerCase().split(";")[0].trim();
    if (declared === DOCX_MIME) return { mime: DOCX_MIME, ext: "docx", kind: "word" };
    if (declared === XLSX_MIME) return { mime: XLSX_MIME, ext: "xlsx", kind: "excel" };
  }
  return null;
}

export function documentR2Key(ownerType: DocumentOwnerType, ownerId: string, documentId: string, ext: string): string {
  return `documents/${ownerType}/${ownerId}/${documentId}.${ext}`;
}

/** Title defaults to the file name without its extension. */
export function defaultDocumentTitle(fileName: string): string {
  const base = fileName.replace(/\.[A-Za-z0-9]{1,8}$/, "").trim();
  return (base || fileName.trim() || "Document").slice(0, 160);
}

/** `Content-Disposition` value with an ASCII fallback plus RFC 5987 `filename*`. */
export function contentDisposition(title: string, ext: string): string {
  const name = `${title.replace(/[\\/\r\n"]+/g, " ").trim() || "document"}.${ext}`;
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/%/g, "_");
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/** WHERE for the documents list: owner match + title search. */
export function buildDocumentsWhere(opts: { ownerType: DocumentOwnerType; ownerId: string; q: string }): SQL {
  const parts: SQL[] = [
    sql`${documents.ownerType} = ${opts.ownerType}`,
    sql`${documents.ownerId} = ${opts.ownerId}`,
  ];
  const q = opts.q.trim();
  if (q) parts.push(sql`${documents.title} like ${`%${escapeLike(q)}%`} escape '\\'`);
  return and(...parts) as SQL;
}

const SORT_COLUMNS = {
  createdAt: documents.createdAt,
  title: documents.title,
  sizeBytes: documents.sizeBytes,
} as const;

export function buildDocumentsOrder(sort: { key: string; dir: "asc" | "desc" }): SQL[] {
  const col = SORT_COLUMNS[sort.key as keyof typeof SORT_COLUMNS] ?? documents.createdAt;
  return [sort.dir === "desc" ? desc(col) : asc(col), asc(documents.id)];
}

/** Whether `user` may download a document (SPEC section 6). */
export function canReadDocument(
  user: { role: "admin" | "client" | "employee"; clientId: string | null; employeeId: string | null },
  doc: { ownerType: DocumentOwnerType; ownerId: string },
): boolean {
  if (user.role === "admin") return true;
  if (user.role === "client") return doc.ownerType === "client" && !!user.clientId && doc.ownerId === user.clientId;
  return doc.ownerType === "employee" && !!user.employeeId && doc.ownerId === user.employeeId;
}
