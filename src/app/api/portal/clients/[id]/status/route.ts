import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { setClientStatus } from "@/lib/portal/data/clients";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { clientStatusBodySchema } from "@/lib/portal/schemas/clients";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Client not found");
  const parsed = await parseJson(request, clientStatusBodySchema);
  if ("response" in parsed) return parsed.response;
  const updated = await setClientStatus(id, parsed.data.status, user);
  if (!updated) throw new HttpError(404, "not_found", "Client not found");
  return jsonOk(updated);
});
