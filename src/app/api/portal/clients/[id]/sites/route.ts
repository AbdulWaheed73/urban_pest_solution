import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getClient } from "@/lib/portal/data/clients";
import { createSite, listSitesForClient } from "@/lib/portal/data/sites";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { siteSchema } from "@/lib/portal/schemas/sites";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const parseClientId = (ctx: Ctx) => uuidParam(ctx.params, "id", "Client not found");

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const clientId = await parseClientId(ctx);
  if (!(await getClient(clientId))) throw new HttpError(404, "not_found", "Client not found");
  return jsonOk(await listSitesForClient(clientId));
});

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const clientId = await parseClientId(ctx);
  const parsed = await parseJson(request, siteSchema);
  if ("response" in parsed) return parsed.response;
  if (!(await getClient(clientId))) throw new HttpError(404, "not_found", "Client not found");
  return jsonOk(await createSite(clientId, parsed.data, user), { status: 201 });
});
