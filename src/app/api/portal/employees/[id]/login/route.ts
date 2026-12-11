import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { createOrResetEmployeeLogin, getEmployee } from "@/lib/portal/data/employees";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { employeeLoginSchema } from "@/lib/portal/schemas/employees";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

// Email is only needed when creating; a reset ignores it.
const bodySchema = employeeLoginSchema.partial();

/** Creates the employee login (201) or resets its password (200). The temp password is in this response only. */
export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const parsed = await parseJson(request, bodySchema);
  if ("response" in parsed) return parsed.response;
  const employee = await getEmployee(id);
  if (!employee) throw new HttpError(404, "not_found", "Employee not found");
  if (!employee.hasLogin && !parsed.data.email) {
    throw new HttpError(400, "validation_error", "Email is required", { email: ["Email is required"] });
  }
  const result = await createOrResetEmployeeLogin(id, parsed.data.email ?? "", user);
  if (!result.ok) {
    if (result.error === "not_found") throw new HttpError(404, "not_found", "Employee not found");
    throw new HttpError(409, "email_taken", "A user with this email already exists", {
      email: ["A user with this email already exists"],
    });
  }
  return jsonOk(result.credentials, {
    status: result.created ? 201 : 200,
    headers: { "Cache-Control": "no-store" },
  });
});

