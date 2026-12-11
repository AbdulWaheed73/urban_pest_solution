import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getClient, updateClient } from "@/lib/portal/data/clients";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { clientUpdateSchema } from "@/lib/portal/schemas/clients";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const parseClientId = (ctx: Ctx) => uuidParam(ctx.params, "id", "Client not found");

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const client = await getClient(await parseClientId(ctx));
  if (!client) throw new HttpError(404, "not_found", "Client not found");
  return jsonOk(client);
});

export const PATCH = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await parseClientId(ctx);
  const parsed = await parseJson(request, clientUpdateSchema);
  if ("response" in parsed) return parsed.response;
  const updated = await updateClient(id, parsed.data, user);
  if (!updated) throw new HttpError(404, "not_found", "Client not found");
  return jsonOk(updated);
});
