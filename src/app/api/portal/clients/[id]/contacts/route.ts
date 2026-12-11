import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { createContact, listContacts } from "@/lib/portal/data/client-contacts";
import { getClient } from "@/lib/portal/data/clients";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { contactSchema } from "@/lib/portal/schemas/contacts";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function requireClient(ctx: Ctx): Promise<string> {
  const id = await uuidParam(ctx.params, "id", "Client not found");
  if (!(await getClient(id))) throw new HttpError(404, "not_found", "Client not found");
  return id;
}

export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const clientId = await requireClient(ctx);
  return jsonOk({ items: await listContacts(clientId) });
});

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const clientId = await requireClient(ctx);
  const parsed = await parseJson(request, contactSchema);
  if ("response" in parsed) return parsed.response;
  return jsonOk(await createContact(clientId, parsed.data, user), { status: 201 });
});
