import { requireApiUser } from "@/lib/portal/api-auth";
import { listEmployeeHistory } from "@/lib/portal/data/visits";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, listResponse, parseListParams } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "employee");
  if (!user.employeeId) throw new HttpError(403, "forbidden", "This account is not linked to an employee");
  const { page, pageSize, sort } = parseListParams(new URL(request.url).searchParams, {
    sortKeys: ["date"],
    defaultSort: "-date",
  });
  const { items, total } = await listEmployeeHistory(getDb(), user.employeeId, { page, pageSize, dir: sort.dir });
  return listResponse(items, page, pageSize, total);
});
