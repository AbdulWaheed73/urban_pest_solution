import { requireApiUser } from "@/lib/portal/api-auth";
import { deleteHoliday } from "@/lib/portal/data/attendance";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { realDateSchema } from "@/lib/portal/schemas/attendance";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ date: string }> };

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const date = realDateSchema.safeParse((await ctx.params).date);
  if (!date.success) throw new HttpError(404, "not_found", "Holiday not found");
  const removed = await deleteHoliday(getDb(), date.data, user);
  if (!removed) throw new HttpError(404, "not_found", "Holiday not found");
  return jsonOk({ ok: true });
});
