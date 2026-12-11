import { requireApiUser } from "@/lib/portal/api-auth";
import { assignmentHttpError } from "@/lib/portal/assignments-http";
import { createAssignment, listAssignments } from "@/lib/portal/data/assignments";
import { todayPk } from "@/lib/portal/dates";
import { handleRoute, jsonOk, listResponse, parseJson, parseListParams } from "@/lib/portal/http";
import { idSchema, isoDateSchema } from "@/lib/portal/schemas/common";
import {
  ASSIGNMENT_LIST_SORT_KEYS,
  assignmentSchema,
  parseAssignmentStatusFilter,
} from "@/lib/portal/schemas/assignments";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const { page, pageSize, q, sort } = parseListParams(sp, {
    sortKeys: ASSIGNMENT_LIST_SORT_KEYS,
    defaultSort: "employee",
  });
  const dateParam = isoDateSchema.safeParse(sp.get("date"));
  const id = (key: string) => {
    const parsed = idSchema.safeParse(sp.get(key));
    return parsed.success ? parsed.data : undefined;
  };
  const { items, total } = await listAssignments({
    page,
    pageSize,
    q,
    sort,
    status: parseAssignmentStatusFilter(sp.get("status")),
    date: dateParam.success ? dateParam.data : todayPk(),
    clientId: id("clientId"),
    employeeId: id("employeeId"),
    siteId: id("siteId"),
  });
  return listResponse(items, page, pageSize, total);
});

export const POST = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "admin");
  const parsed = await parseJson(request, assignmentSchema);
  if ("response" in parsed) return parsed.response;
  const result = await createAssignment(parsed.data, user);
  if (!result.ok) throw assignmentHttpError(result.error);
  return jsonOk(result.assignment, { status: 201 });
});
