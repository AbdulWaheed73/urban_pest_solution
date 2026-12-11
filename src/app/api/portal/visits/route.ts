import { requireApiUser } from "@/lib/portal/api-auth";
import { listVisitsAdmin } from "@/lib/portal/data/visits-admin";
import { getDb } from "@/lib/portal/db";
import { todayPk } from "@/lib/portal/dates";
import { handleRoute, listResponse, parseListParams } from "@/lib/portal/http";
import { idSchema } from "@/lib/portal/schemas/common";
import {
  VISIT_LIST_SORT_KEYS,
  parseVerificationFilter,
  parseVisitStatusFilter,
  resolveDateRange,
} from "@/lib/portal/visits-query";

export const dynamic = "force-dynamic";

const optionalId = (v: string | null) => (v && idSchema.safeParse(v).success ? v : undefined);

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const { page, pageSize, q, sort } = parseListParams(sp, { sortKeys: VISIT_LIST_SORT_KEYS, defaultSort: "priority" });
  const range = resolveDateRange(sp.get("from"), sp.get("to"), todayPk());
  const { items, total } = await listVisitsAdmin(getDb(), {
    page,
    pageSize,
    q,
    sort,
    employeeId: optionalId(sp.get("employeeId")),
    clientId: optionalId(sp.get("clientId")),
    siteId: optionalId(sp.get("siteId")),
    verification: parseVerificationFilter(sp.get("verification")),
    status: parseVisitStatusFilter(sp.get("status")),
    ...range,
  });
  return listResponse(items, page, pageSize, total);
});
