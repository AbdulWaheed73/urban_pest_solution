import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { addAdjustment } from "@/lib/portal/data/payroll";
import { getDb } from "@/lib/portal/db";
import { handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { adjustmentSchema } from "@/lib/portal/schemas/payroll";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ periodId: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const periodId = await uuidParam(ctx.params, "periodId", "Payroll period not found");
  const parsed = await parseJson(request, adjustmentSchema);
  if ("response" in parsed) return parsed.response;
  const result = await addAdjustment(getDb(), { ...parsed.data, periodId, actorUserId: user.id });
  return jsonOk(result, { status: 201 });
});
