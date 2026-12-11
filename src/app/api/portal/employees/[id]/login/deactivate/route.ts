import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { setEmployeeLoginActive } from "@/lib/portal/data/employees";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { employeeLoginToggleSchema } from "@/lib/portal/schemas/employees";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Body `{ active }`: false disables the login (and ends its sessions), true re-enables it. */
export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const parsed = await parseJson(request, employeeLoginToggleSchema);
  if ("response" in parsed) return parsed.response;
  const result = await setEmployeeLoginActive(id, parsed.data.active, user);
  if (!result.ok) {
    if (result.error === "not_found") throw new HttpError(404, "not_found", "Employee not found");
    throw new HttpError(409, "no_login", "This employee has no login");
  }
  return jsonOk(result.employee);
});
