import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getClientVisit } from "@/lib/portal/data/client-visits";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "client");
  if (!user.clientId) throw new HttpError(403, "forbidden", "This account is not linked to a client");
  const id = await uuidParam(ctx.params, "id", "Visit not found");
  const visit = await getClientVisit(getDb(), user.clientId, id);
  if (!visit) throw new HttpError(404, "not_found", "Visit not found");
  return jsonOk(visit);
});
