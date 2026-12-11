import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { assignmentHttpError } from "@/lib/portal/assignments-http";
import { endAssignment } from "@/lib/portal/data/assignments";
import { handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { assignmentEndSchema } from "@/lib/portal/schemas/assignments";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Assignment not found");
  // Empty body is allowed (end today).
  const text = await request.text();
  const body = text.trim()
    ? await parseJson(new Request(request.url, { method: "POST", body: text }), assignmentEndSchema)
    : { data: {} as { endDate?: string } };
  if ("response" in body) return body.response;
  const result = await endAssignment(id, body.data.endDate, user);
  if (!result.ok) throw assignmentHttpError(result.error);
  return jsonOk(result.assignment);
});
