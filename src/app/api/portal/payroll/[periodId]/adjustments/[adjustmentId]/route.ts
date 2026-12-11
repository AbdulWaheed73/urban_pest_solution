import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { deleteAdjustment } from "@/lib/portal/data/payroll";
import { getDb } from "@/lib/portal/db";
import { handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ periodId: string; adjustmentId: string }> };

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const periodId = await uuidParam(ctx.params, "periodId", "Payroll period not found");
  const adjustmentId = await uuidParam(ctx.params, "adjustmentId", "Adjustment not found");
  const period = await deleteAdjustment(getDb(), { periodId, adjustmentId, actorUserId: user.id });
  return jsonOk({ period });
});
