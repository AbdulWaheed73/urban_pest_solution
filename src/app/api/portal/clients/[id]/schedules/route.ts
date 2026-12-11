import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { createSchedule } from "@/lib/portal/data/client-finance";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { scheduleSchema } from "@/lib/portal/schemas/finance";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Client not found");
  const parsed = await parseJson(request, scheduleSchema);
  if ("response" in parsed) return parsed.response;
  const created = await createSchedule(id, parsed.data, user);
  if (!created) throw new HttpError(404, "not_found", "Client not found");
  return jsonOk(created, { status: 201 });
});
