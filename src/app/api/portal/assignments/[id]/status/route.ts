import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { assignmentHttpError } from "@/lib/portal/assignments-http";
import { setAssignmentActive } from "@/lib/portal/data/assignments";
import { handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { assignmentStatusBodySchema } from "@/lib/portal/schemas/assignments";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Assignment not found");
  const parsed = await parseJson(request, assignmentStatusBodySchema);
  if ("response" in parsed) return parsed.response;
  const result = await setAssignmentActive(id, parsed.data.isActive, user);
  if (!result.ok) throw assignmentHttpError(result.error);
  return jsonOk(result.assignment);
});
