import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { setSiteStatus } from "@/lib/portal/data/sites";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { siteStatusBodySchema } from "@/lib/portal/schemas/sites";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ siteId: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "siteId", "Site not found");
  const parsed = await parseJson(request, siteStatusBodySchema);
  if ("response" in parsed) return parsed.response;
  const updated = await setSiteStatus(id, parsed.data.isActive, user);
  if (!updated) throw new HttpError(404, "not_found", "Site not found");
  return jsonOk(updated);
});
