import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getVisitAdmin } from "@/lib/portal/data/visits-admin";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const detail = await getVisitAdmin(getDb(), await uuidParam(ctx.params, "id", "Visit not found"));
  if (!detail) throw new HttpError(404, "not_found", "Visit not found");
  return jsonOk(detail);
});
