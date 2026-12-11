import { requireApiUser } from "@/lib/portal/api-auth";
import { listClientDocuments } from "@/lib/portal/data/client-portal-files";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, listResponse, parseListParams } from "@/lib/portal/http";
import { DOCUMENT_LIST_SORT_KEYS } from "@/lib/portal/schemas/documents";

export const dynamic = "force-dynamic";

/** Signed-in client only; always the session's own client documents. */
export const GET = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "client");
  if (!user.clientId) throw new HttpError(403, "forbidden", "This account is not linked to a client");
  const { page, pageSize, q, sort } = parseListParams(new URL(request.url).searchParams, {
    sortKeys: DOCUMENT_LIST_SORT_KEYS,
    defaultSort: "-createdAt",
  });
  const { items, total } = await listClientDocuments(getDb(), user.clientId, { page, pageSize, q, sort });
  return listResponse(items, page, pageSize, total);
});
