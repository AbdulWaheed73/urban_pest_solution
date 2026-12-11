import { requireApiUser } from "@/lib/portal/api-auth";
import { visitsSummary } from "@/lib/portal/data/visits-admin";
import { getDb } from "@/lib/portal/db";
import { todayPk } from "@/lib/portal/dates";
import { handleRoute, jsonOk } from "@/lib/portal/http";
import { resolveDateRange } from "@/lib/portal/visits-query";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  return jsonOk(await visitsSummary(getDb(), resolveDateRange(sp.get("from"), sp.get("to"), todayPk())));
});
