import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getDocument } from "@/lib/portal/data/documents";
import { getBindings } from "@/lib/portal/db";
import { canReadDocument, contentDisposition } from "@/lib/portal/documents-query";
import { HttpError, handleRoute } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ documentId: string }> };

const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};

/** SPEC section 6: admin all; client own client docs; employee own docs. */
export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, ["admin", "client", "employee"]);
  const id = await uuidParam(ctx.params, "documentId", "Document not found");
  const doc = await getDocument(id);
  if (!doc) throw new HttpError(404, "not_found", "Document not found");
  if (!canReadDocument(user, doc)) throw new HttpError(403, "forbidden", "You do not have access to this document");

  const object = await getBindings().FILES.get(doc.r2Key);
  if (!object) throw new HttpError(404, "not_found", "File is missing from storage");

  return new Response(object.body, {
    headers: {
      "Content-Type": doc.mime,
      "Content-Length": String(object.size),
      "Content-Disposition": contentDisposition(doc.title, EXT_BY_MIME[doc.mime] ?? "bin"),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
