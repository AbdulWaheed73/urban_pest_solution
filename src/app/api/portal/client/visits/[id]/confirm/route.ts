import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { confirmVisit } from "@/lib/portal/data/client-visits";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { confirmVisitSchema } from "@/lib/portal/schemas/client-visits";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "client");
  if (!user.clientId) throw new HttpError(403, "forbidden", "This account is not linked to a client");
  const id = await uuidParam(ctx.params, "id", "Visit not found");
  const parsed = await parseJson(request, confirmVisitSchema);
  if ("response" in parsed) return parsed.response;
  const confirmation = await confirmVisit(getDb(), {
    clientId: user.clientId,
    visitId: id,
    action: parsed.data.action,
    note: parsed.data.note,
    byUserId: user.id,
  });
  return jsonOk(confirmation, { status: 201 });
});
