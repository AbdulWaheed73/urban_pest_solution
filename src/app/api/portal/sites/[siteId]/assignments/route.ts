import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { listAssignmentsFor } from "@/lib/portal/data/assignments";
import { getSite } from "@/lib/portal/data/sites";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ siteId: string }> };

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "siteId", "Site not found");
  if (!(await getSite(id))) throw new HttpError(404, "not_found", "Site not found");
  return jsonOk(await listAssignmentsFor({ siteId: id }));
});
