import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { listAssignmentsFor } from "@/lib/portal/data/assignments";
import { getEmployee } from "@/lib/portal/data/employees";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  if (!(await getEmployee(id))) throw new HttpError(404, "not_found", "Employee not found");
  return jsonOk(await listAssignmentsFor({ employeeId: id }));
});
