import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getPeriodDetail } from "@/lib/portal/data/payroll";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ periodId: string }> };

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "periodId", "Payroll period not found");
  const detail = await getPeriodDetail(getDb(), id);
  if (!detail) throw new HttpError(404, "not_found", "Payroll period not found");
  return jsonOk(detail);
});
