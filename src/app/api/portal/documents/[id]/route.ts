import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { deleteDocumentRow, getDocument, renameDocument } from "@/lib/portal/data/documents";
import { getBindings } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { documentUpdateSchema } from "@/lib/portal/schemas/documents";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Document not found");
  const parsed = await parseJson(request, documentUpdateSchema);
  if ("response" in parsed) return parsed.response;
  const updated = await renameDocument(id, parsed.data.title, user);
  if (!updated) throw new HttpError(404, "not_found", "Document not found");
  return jsonOk(updated);
});

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Document not found");
  const doc = await getDocument(id);
  if (!doc) throw new HttpError(404, "not_found", "Document not found");
  await getBindings().FILES.delete(doc.r2Key);
  await deleteDocumentRow(id, user);
  return jsonOk({ ok: true });
});
