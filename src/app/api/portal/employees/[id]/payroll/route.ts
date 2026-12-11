import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getEmployeePayrollHistory } from "@/lib/portal/data/payroll";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { historyQuerySchema } from "@/lib/portal/schemas/payroll";
import { eq } from "drizzle-orm";
import { employees } from "@/lib/portal/schema/employees";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const sp = new URL(request.url).searchParams;
  const q = historyQuerySchema.safeParse({
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
  });
  if (!q.success) throw new HttpError(400, "validation_error", "Invalid query");
  const db = getDb();
  const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.id, id)).limit(1);
  if (!emp) throw new HttpError(404, "not_found", "Employee not found");
  return jsonOk(await getEmployeePayrollHistory(db, id, q.data));
});
