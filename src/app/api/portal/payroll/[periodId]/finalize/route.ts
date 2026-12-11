import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { finalizePeriod } from "@/lib/portal/data/payroll";
import { getDb } from "@/lib/portal/db";
import { handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ periodId: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const periodId = await uuidParam(ctx.params, "periodId", "Payroll period not found");
  return jsonOk({ period: await finalizePeriod(getDb(), periodId, user) });
});
