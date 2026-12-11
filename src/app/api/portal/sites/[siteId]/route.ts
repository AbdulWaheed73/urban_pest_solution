import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getSite, updateSite } from "@/lib/portal/data/sites";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { siteUpdateSchema } from "@/lib/portal/schemas/sites";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ siteId: string }> };

const parseSiteId = (ctx: Ctx) => uuidParam(ctx.params, "siteId", "Site not found");

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const site = await getSite(await parseSiteId(ctx));
  if (!site) throw new HttpError(404, "not_found", "Site not found");
  return jsonOk(site);
});

export const PATCH = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await parseSiteId(ctx);
  const parsed = await parseJson(request, siteUpdateSchema);
  if ("response" in parsed) return parsed.response;
  const updated = await updateSite(id, parsed.data, user);
  if (!updated) throw new HttpError(404, "not_found", "Site not found");
  return jsonOk(updated);
});
