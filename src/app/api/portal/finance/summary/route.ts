import { requireApiUser } from "@/lib/portal/api-auth";
import { getReceivablesSummary } from "@/lib/portal/data/client-finance";
import { handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  return jsonOk(await getReceivablesSummary());
});
