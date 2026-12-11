import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { setLoginActive } from "@/lib/portal/data/client-contacts";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { loginToggleSchema } from "@/lib/portal/schemas/contacts";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; contactId: string }> };

/** Body `{ active }`: false disables the login (and ends its sessions), true re-enables it. */
export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const clientId = await uuidParam(ctx.params, "id", "Client not found");
  const contactId = await uuidParam(ctx.params, "contactId", "Contact not found");
  const parsed = await parseJson(request, loginToggleSchema);
  if ("response" in parsed) return parsed.response;
  const result = await setLoginActive(clientId, contactId, parsed.data.active, user);
  if (!result.ok) {
    if (result.error === "not_found") throw new HttpError(404, "not_found", "Contact not found");
    throw new HttpError(409, "no_login", "This contact has no portal login");
  }
  return jsonOk(result.contact);
});
