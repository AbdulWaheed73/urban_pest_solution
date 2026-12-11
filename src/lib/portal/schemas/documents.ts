import { z } from "zod";
import { idSchema } from "./common";

export const DOCUMENT_OWNER_TYPE_VALUES = ["client", "employee"] as const;
export const documentOwnerTypeSchema = z.enum(DOCUMENT_OWNER_TYPE_VALUES);
export type DocumentOwnerType = z.infer<typeof documentOwnerTypeSchema>;

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_LIST_SORT_KEYS = ["createdAt", "title", "sizeBytes"] as const;

export const documentTitleSchema = z.string().trim().min(1, "Title is required").max(160, "Title is too long");

export const documentUpdateSchema = z.object({ title: documentTitleSchema });

export const documentOwnerQuerySchema = z.object({
  ownerType: documentOwnerTypeSchema,
  ownerId: idSchema,
});

export type DocumentKind = "pdf" | "image" | "word" | "excel";

/** Row shape of `GET /api/portal/documents`. */
export interface DocumentItem {
  id: string;
  ownerType: DocumentOwnerType;
  ownerId: string;
  title: string;
  mime: string;
  sizeBytes: number;
  uploadedByUserId: string;
  uploadedByEmail: string | null;
  createdAt: number;
}

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function documentKindFromMime(mime: string): DocumentKind | null {
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime === DOCX_MIME) return "word";
  if (mime === XLSX_MIME) return "excel";
  return null;
}
