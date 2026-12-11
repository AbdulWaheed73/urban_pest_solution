import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { regenerateSiteQr } from "@/lib/portal/data/sites";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ siteId: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "siteId", "Site not found");
  const updated = await regenerateSiteQr(id, user);
  if (!updated) throw new HttpError(404, "not_found", "Site not found");
  return jsonOk(updated);
});
