import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { addVisitNote } from "@/lib/portal/data/visits-admin";
import { getDb } from "@/lib/portal/db";
import { handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { visitNoteSchema } from "@/lib/portal/schemas/visits";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const visitId = await uuidParam(ctx.params, "id", "Visit not found");
  const parsed = await parseJson(request, visitNoteSchema);
  if ("response" in parsed) return parsed.response;
  await addVisitNote(getDb(), { visitId, note: parsed.data.note, actorUserId: user.id });
  return jsonOk({ ok: true });
});
