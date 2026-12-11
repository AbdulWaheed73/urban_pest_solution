import { requireApiUser } from "@/lib/portal/api-auth";
import { getClientFinanceView } from "@/lib/portal/data/client-portal-files";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

/** Signed-in client only; read-only view of the session's own schedule and payments. */
export const GET = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "client");
  if (!user.clientId) throw new HttpError(403, "forbidden", "This account is not linked to a client");
  return jsonOk(await getClientFinanceView(user.clientId, getDb()));
});
