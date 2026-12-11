import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getClientFinance } from "@/lib/portal/data/client-finance";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Client not found");
  const finance = await getClientFinance(id);
  if (!finance) throw new HttpError(404, "not_found", "Client not found");
  return jsonOk(finance);
});
