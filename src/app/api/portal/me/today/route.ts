import { requireApiUser } from "@/lib/portal/api-auth";
import { listTodayForEmployee } from "@/lib/portal/data/visits";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "employee");
  if (!user.employeeId) throw new HttpError(403, "forbidden", "This account is not linked to an employee");
  const date = todayPk();
  const items = await listTodayForEmployee(getDb(), user.employeeId, date);
  return jsonOk({ date, items });
});
