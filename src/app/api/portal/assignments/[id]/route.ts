import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { assignmentHttpError } from "@/lib/portal/assignments-http";
import { deleteAssignment, getAssignmentRow, updateAssignment } from "@/lib/portal/data/assignments";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { assignmentUpdateSchema } from "@/lib/portal/schemas/assignments";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const parseId = (ctx: Ctx) => uuidParam(ctx.params, "id", "Assignment not found");

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const row = await getAssignmentRow(await parseId(ctx));
  if (!row) throw new HttpError(404, "not_found", "Assignment not found");
  return jsonOk(row);
});

export const PATCH = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await parseId(ctx);
  const parsed = await parseJson(request, assignmentUpdateSchema);
  if ("response" in parsed) return parsed.response;
  const result = await updateAssignment(id, parsed.data, user);
  if (!result.ok) throw assignmentHttpError(result.error);
  return jsonOk(result.assignment);
});

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const result = await deleteAssignment(await parseId(ctx), user);
  if (!result.ok) throw assignmentHttpError(result.error);
  return jsonOk({ ok: true });
});
