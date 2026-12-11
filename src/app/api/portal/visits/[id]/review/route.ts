import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { reviewVisit } from "@/lib/portal/data/visits-admin";
import { getDb } from "@/lib/portal/db";
import { handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { reviewSchema } from "@/lib/portal/schemas/visits";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const visitId = await uuidParam(ctx.params, "id", "Visit not found");
  const parsed = await parseJson(request, reviewSchema);
  if ("response" in parsed) return parsed.response;
  const result = await reviewVisit(getDb(), {
    visitId,
    action: parsed.data.action,
    note: parsed.data.note ?? null,
    actorUserId: user.id,
  });
  return jsonOk(result);
});
