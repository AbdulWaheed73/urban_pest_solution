import { requireApiUser } from "@/lib/portal/api-auth";
import { listAssignedStaffForClient } from "@/lib/portal/data/assignments";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

/** Staff currently assigned to each of the signed-in client's sites. */
export const GET = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "client");
  if (!user.clientId) throw new HttpError(403, "forbidden", "This account is not linked to a client");
  return jsonOk(await listAssignedStaffForClient(getDb(), user.clientId, todayPk()));
});
