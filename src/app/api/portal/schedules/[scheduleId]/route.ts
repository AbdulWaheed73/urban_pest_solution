import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { deleteSchedule, updateSchedule } from "@/lib/portal/data/client-finance";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { scheduleUpdateSchema } from "@/lib/portal/schemas/finance";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ scheduleId: string }> };

const parseId = (ctx: Ctx) => uuidParam(ctx.params, "scheduleId", "Schedule not found");

export const PATCH = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await parseId(ctx);
  const parsed = await parseJson(request, scheduleUpdateSchema);
  if ("response" in parsed) return parsed.response;
  const updated = await updateSchedule(id, parsed.data, user);
  if (!updated) throw new HttpError(404, "not_found", "Schedule not found");
  return jsonOk(updated);
});

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await parseId(ctx);
  if (!(await deleteSchedule(id, user))) throw new HttpError(404, "not_found", "Schedule not found");
  return jsonOk({ ok: true });
});
