import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { recomputeMonth } from "@/lib/portal/data/attendance";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { parseMonth } from "@/lib/portal/attendance-http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const { year, month } = parseMonth(request);
  const counts = await recomputeMonth(getDb(), id, year, month, user);
  if (!counts) throw new HttpError(404, "not_found", "Employee not found");
  return jsonOk(counts);
});
