import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { clearManualDay, setManualDay } from "@/lib/portal/data/attendance";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { realDateSchema, setDaySchema } from "@/lib/portal/schemas/attendance";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; date: string }> };

async function parseDate(ctx: Ctx): Promise<string> {
  const parsed = realDateSchema.safeParse((await ctx.params).date);
  if (!parsed.success) throw new HttpError(400, "validation_error", "Invalid date", { date: ["Use a real YYYY-MM-DD date"] });
  return parsed.data;
}

export const PUT = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const date = await parseDate(ctx);
  const parsed = await parseJson(request, setDaySchema);
  if ("response" in parsed) return parsed.response;
  const result = await setManualDay(getDb(), {
    employeeId: id,
    date,
    status: parsed.data.status,
    note: parsed.data.note,
    actorUserId: user.id,
  });
  if (!result.ok) {
    if (result.error === "not_found") throw new HttpError(404, "not_found", "Employee not found");
    if (result.error === "future_date") throw new HttpError(400, "future_date", "Cannot mark a future date");
    throw new HttpError(400, "outside_employment", "Date is outside the employee's employment dates");
  }
  return jsonOk({ ok: true });
});

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const date = await parseDate(ctx);
  const result = await clearManualDay(getDb(), { employeeId: id, date, actorUserId: user.id });
  if (!result.ok) {
    if (result.error === "not_found") throw new HttpError(404, "not_found", "No attendance row for that date");
    throw new HttpError(409, "not_manual", "That day has no manual override");
  }
  return jsonOk({ ok: true });
});
