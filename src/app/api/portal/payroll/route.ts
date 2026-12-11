import { requireApiUser } from "@/lib/portal/api-auth";
import { parseMonth } from "@/lib/portal/attendance-http";
import { listPayroll } from "@/lib/portal/data/payroll";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk, parseListParams } from "@/lib/portal/http";
import { PAYROLL_SORT_KEYS, payrollFilterSchema, type PayrollSortKey } from "@/lib/portal/schemas/payroll";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const { year, month } = parseMonth(request);
  const { page, pageSize, q, sort } = parseListParams(sp, { sortKeys: PAYROLL_SORT_KEYS, defaultSort: "name" });
  const status = payrollFilterSchema.safeParse(sp.get("status") ?? "all");
  if (!status.success) throw new HttpError(400, "validation_error", "Invalid status filter");
  return jsonOk(
    await listPayroll(getDb(), {
      year,
      month,
      page,
      pageSize,
      q,
      status: status.data,
      sort: { key: sort.key as PayrollSortKey, dir: sort.dir },
    }),
  );
});
