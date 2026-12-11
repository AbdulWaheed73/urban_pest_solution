import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { deleteContact, updateContact } from "@/lib/portal/data/client-contacts";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { contactUpdateSchema } from "@/lib/portal/schemas/contacts";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; contactId: string }> };

async function ids(ctx: Ctx) {
  return {
    clientId: await uuidParam(ctx.params, "id", "Client not found"),
    contactId: await uuidParam(ctx.params, "contactId", "Contact not found"),
  };
}

export const PATCH = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const { clientId, contactId } = await ids(ctx);
  const parsed = await parseJson(request, contactUpdateSchema);
  if ("response" in parsed) return parsed.response;
  const updated = await updateContact(clientId, contactId, parsed.data, user);
  if (!updated) throw new HttpError(404, "not_found", "Contact not found");
  return jsonOk(updated);
});

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const { clientId, contactId } = await ids(ctx);
  if (!(await deleteContact(clientId, contactId, user))) throw new HttpError(404, "not_found", "Contact not found");
  return jsonOk({ ok: true });
});
