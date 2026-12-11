import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { setPrimaryContact } from "@/lib/portal/data/client-contacts";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; contactId: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const clientId = await uuidParam(ctx.params, "id", "Client not found");
  const contactId = await uuidParam(ctx.params, "contactId", "Contact not found");
  const updated = await setPrimaryContact(clientId, contactId, user);
  if (!updated) throw new HttpError(404, "not_found", "Contact not found");
  return jsonOk(updated);
});
