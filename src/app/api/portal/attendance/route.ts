import { requireApiUser } from "@/lib/portal/api-auth";
import { getAttendanceMatrix } from "@/lib/portal/data/attendance";
import { getDb } from "@/lib/portal/db";
import { todayPk } from "@/lib/portal/dates";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { matrixStatusSchema, monthQuerySchema } from "@/lib/portal/schemas/attendance";
import { paginationSchema } from "@/lib/portal/schemas/common";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const today = todayPk();
  const month = monthQuerySchema.safeParse({
    year: sp.get("year") ?? today.slice(0, 4),
    month: sp.get("month") ?? today.slice(5, 7),
  });
  const page = paginationSchema.safeParse({
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
    q: sp.get("q") ?? undefined,
  });
  const status = matrixStatusSchema.safeParse(sp.get("status") ?? "active");
  if (!month.success || !page.success || !status.success) {
    throw new HttpError(400, "validation_error", "Invalid query");
  }
  return jsonOk(await getAttendanceMatrix(getDb(), { ...month.data, ...page.data, status: status.data }));
});
