import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { resetEmployeeDevice } from "@/lib/portal/data/employees";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const updated = await resetEmployeeDevice(id, user);
  if (!updated) throw new HttpError(404, "not_found", "Employee not found");
  return jsonOk(updated);
});
