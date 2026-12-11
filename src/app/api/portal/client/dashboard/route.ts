import { requireApiUser } from "@/lib/portal/api-auth";
import { getClientDashboard } from "@/lib/portal/data/client-portal";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

/** Signed-in client only; always scoped to the session's own client id. */
export const GET = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "client");
  if (!user.clientId) throw new HttpError(403, "forbidden", "This account is not linked to a client");
  const data = await getClientDashboard(getDb(), user.clientId, todayPk());
  if (!data) throw new HttpError(404, "not_found", "Client not found");
  return jsonOk(data);
});
