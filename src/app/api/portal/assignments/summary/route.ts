import { requireApiUser } from "@/lib/portal/api-auth";
import { getAssignmentSummary } from "@/lib/portal/data/assignments";
import { todayPk } from "@/lib/portal/dates";
import { handleRoute, jsonOk } from "@/lib/portal/http";
import { isoDateSchema } from "@/lib/portal/schemas/common";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const date = isoDateSchema.safeParse(new URL(request.url).searchParams.get("date"));
  return jsonOk(await getAssignmentSummary(date.success ? date.data : todayPk()));
});
