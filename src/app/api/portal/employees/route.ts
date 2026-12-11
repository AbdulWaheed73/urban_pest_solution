import { requireApiUser } from "@/lib/portal/api-auth";
import { createEmployee, listEmployees } from "@/lib/portal/data/employees";
import { parseEmployeeStatusFilter } from "@/lib/portal/employees-query";
import { handleRoute, jsonOk, listResponse, parseJson, parseListParams } from "@/lib/portal/http";
import { EMPLOYEE_LIST_SORT_KEYS, employeeSchema } from "@/lib/portal/schemas/employees";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const { page, pageSize, q, sort } = parseListParams(sp, {
    sortKeys: EMPLOYEE_LIST_SORT_KEYS,
    defaultSort: "fullName",
  });
  const status = parseEmployeeStatusFilter(sp.get("status"));
  const { items, total } = await listEmployees({ page, pageSize, q, status, sort });
  return listResponse(items, page, pageSize, total);
});

export const POST = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "admin");
  const parsed = await parseJson(request, employeeSchema);
  if ("response" in parsed) return parsed.response;
  const created = await createEmployee(parsed.data, user);
  return jsonOk(created, { status: 201 });
});
