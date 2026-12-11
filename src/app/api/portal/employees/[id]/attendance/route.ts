import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getMonthGrid } from "@/lib/portal/data/attendance";
import { getDb } from "@/lib/portal/db";
import { parseMonth } from "@/lib/portal/attendance-http";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const { year, month } = parseMonth(request);
  const grid = await getMonthGrid(getDb(), id, year, month);
  if (!grid) throw new HttpError(404, "not_found", "Employee not found");
  return jsonOk(grid);
});
