import { requireApiUser } from "@/lib/portal/api-auth";
import { createDocument, listDocuments, ownerExists } from "@/lib/portal/data/documents";
import { getBindings } from "@/lib/portal/db";
import { defaultDocumentTitle, detectDocumentType, documentR2Key } from "@/lib/portal/documents-query";
import { HttpError, handleRoute, jsonOk, listResponse, parseListParams } from "@/lib/portal/http";
import {
  DOCUMENT_LIST_SORT_KEYS,
  DOCUMENT_MAX_BYTES,
  documentOwnerQuerySchema,
  documentTitleSchema,
} from "@/lib/portal/schemas/documents";

export const dynamic = "force-dynamic";

const UNSUPPORTED = "Upload a PDF, PNG, JPEG, WEBP, Word (.docx) or Excel (.xlsx) file";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const owner = documentOwnerQuerySchema.safeParse({
    ownerType: sp.get("ownerType"),
    ownerId: sp.get("ownerId"),
  });
  if (!owner.success) throw new HttpError(400, "validation_error", "ownerType and ownerId are required");
  const { page, pageSize, q, sort } = parseListParams(sp, {
    sortKeys: DOCUMENT_LIST_SORT_KEYS,
    defaultSort: "-createdAt",
  });
  const { items, total } = await listDocuments({ ...owner.data, page, pageSize, q, sort });
  return listResponse(items, page, pageSize, total);
});

export const POST = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "admin");

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > DOCUMENT_MAX_BYTES + 64 * 1024) {
    throw new HttpError(413, "file_too_large", "File must be 10 MB or smaller");
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "invalid_form", "Expected multipart form data");
  }

  const owner = documentOwnerQuerySchema.safeParse({
    ownerType: form.get("ownerType"),
    ownerId: form.get("ownerId"),
  });
  if (!owner.success) throw new HttpError(400, "validation_error", "ownerType and ownerId are required");
  if (!(await ownerExists(owner.data.ownerType, owner.data.ownerId))) {
    throw new HttpError(404, "not_found", "Owner not found");
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new HttpError(400, "validation_error", "Choose a file", { file: ["Choose a file"] });
  }
  if (file.size === 0) throw new HttpError(400, "validation_error", "File is empty", { file: ["File is empty"] });
  if (file.size > DOCUMENT_MAX_BYTES) {
    throw new HttpError(413, "file_too_large", "File must be 10 MB or smaller", {
      file: ["File must be 10 MB or smaller"],
    });
  }

  const rawTitle = form.get("title");
  const titleInput = typeof rawTitle === "string" && rawTitle.trim() ? rawTitle : defaultDocumentTitle(file.name);
  const title = documentTitleSchema.safeParse(titleInput);
  if (!title.success) {
    throw new HttpError(400, "validation_error", "Invalid title", {
      title: [title.error.issues[0]?.message ?? "Invalid title"],
    });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectDocumentType(bytes, file.type);
  if (!type) throw new HttpError(415, "unsupported_type", UNSUPPORTED, { file: [UNSUPPORTED] });

  const id = crypto.randomUUID();
  const r2Key = documentR2Key(owner.data.ownerType, owner.data.ownerId, id, type.ext);
  const { FILES } = getBindings();
  await FILES.put(r2Key, bytes, { httpMetadata: { contentType: type.mime } });
  try {
    const created = await createDocument(
      { id, ...owner.data, title: title.data, r2Key, mime: type.mime, sizeBytes: bytes.byteLength },
      user,
    );
    return jsonOk(created, { status: 201 });
  } catch (err) {
    await FILES.delete(r2Key);
    throw err;
  }
});
