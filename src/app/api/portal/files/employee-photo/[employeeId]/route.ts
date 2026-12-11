import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { clientMaySeeEmployee } from "@/lib/portal/data/assignments";
import { getEmployee } from "@/lib/portal/data/employees";
import { getBindings, getDb } from "@/lib/portal/db";
import { HttpError, handleRoute } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ employeeId: string }> };

/** Admin: any employee photo. Employee: their own only. Client: staff assigned to their sites today or in the last 90 days. */
export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, ["admin", "employee", "client"]);
  const employeeId = await uuidParam(ctx.params, "employeeId", "Photo not found");
  if (user.role === "employee" && user.employeeId !== employeeId) {
    throw new HttpError(404, "not_found", "Photo not found");
  }
  if (user.role === "client") {
    if (!user.clientId || !(await clientMaySeeEmployee(getDb(), user.clientId, employeeId))) {
      throw new HttpError(404, "not_found", "Photo not found");
    }
  }
  const employee = await getEmployee(employeeId);
  if (!employee?.photoKey) throw new HttpError(404, "not_found", "Photo not found");

  const object = await getBindings().FILES.get(employee.photoKey);
  if (!object) throw new HttpError(404, "not_found", "Photo not found");

  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
      "Content-Length": String(object.size),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
