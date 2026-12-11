import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { setEmployeeStatus } from "@/lib/portal/data/employees";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { employeeStatusBodySchema } from "@/lib/portal/schemas/employees";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const parsed = await parseJson(request, employeeStatusBodySchema);
  if ("response" in parsed) return parsed.response;
  const updated = await setEmployeeStatus(id, parsed.data.status, user);
  if (!updated) throw new HttpError(404, "not_found", "Employee not found");
  return jsonOk(updated);
});
