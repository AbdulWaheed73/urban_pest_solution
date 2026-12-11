import { requireApiUser } from "@/lib/portal/api-auth";
import { getAdminDashboard } from "@/lib/portal/data/dashboard";
import { getDb } from "@/lib/portal/db";
import { handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  return jsonOk(await getAdminDashboard(getDb()), {
    headers: { "Cache-Control": "private, no-store" },
  });
});
