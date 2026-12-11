import { requireApiUser } from "@/lib/portal/api-auth";
import { parseMonth } from "@/lib/portal/attendance-http";
import { recomputeMonthDrafts } from "@/lib/portal/data/payroll";
import { getDb } from "@/lib/portal/db";
import { handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

/** Refreshes every draft period of the month from current attendance. */
export const POST = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const { year, month } = parseMonth(request);
  return jsonOk(await recomputeMonthDrafts(getDb(), year, month));
});
