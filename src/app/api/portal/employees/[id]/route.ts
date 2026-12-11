import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getEmployee, updateEmployee } from "@/lib/portal/data/employees";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { employeeUpdateSchema } from "@/lib/portal/schemas/employees";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const parseId = (ctx: Ctx) => uuidParam(ctx.params, "id", "Employee not found");

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const employee = await getEmployee(await parseId(ctx));
  if (!employee) throw new HttpError(404, "not_found", "Employee not found");
  return jsonOk(employee);
});

export const PATCH = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await parseId(ctx);
  const parsed = await parseJson(request, employeeUpdateSchema);
  if ("response" in parsed) return parsed.response;
  const result = await updateEmployee(id, parsed.data, user);
  if (!result.ok) {
    if (result.error === "not_found") throw new HttpError(404, "not_found", "Employee not found");
    throw new HttpError(400, "validation_error", "Invalid input", {
      endedOn: ["End date cannot be before the joined date"],
    });
  }
  return jsonOk(result.employee);
});
