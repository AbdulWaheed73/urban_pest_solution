import { requireApiUser } from "@/lib/portal/api-auth";
import { parseClientRange } from "@/lib/portal/client-visits-http";
import { listClientPhotos } from "@/lib/portal/data/client-visits";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk, parseListParams } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "client");
  if (!user.clientId) throw new HttpError(403, "forbidden", "This account is not linked to a client");
  const sp = new URL(request.url).searchParams;
  const { page, pageSize } = parseListParams(sp, { sortKeys: ["date"], defaultSort: "-date" });
  return jsonOk(await listClientPhotos(getDb(), user.clientId, { page, pageSize, ...parseClientRange(sp) }));
});
