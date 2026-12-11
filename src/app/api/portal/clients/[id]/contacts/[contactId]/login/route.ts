import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { createOrResetLogin } from "@/lib/portal/data/client-contacts";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; contactId: string }> };

/** Creates the portal login, or resets the password when one exists. The temp password is in this response only. */
export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const clientId = await uuidParam(ctx.params, "id", "Client not found");
  const contactId = await uuidParam(ctx.params, "contactId", "Contact not found");
  const result = await createOrResetLogin(clientId, contactId, user);
  if (!result.ok) {
    if (result.error === "not_found") throw new HttpError(404, "not_found", "Contact not found");
    if (result.error === "email_required") {
      throw new HttpError(400, "email_required", "Add an email to this contact first", {
        email: ["Add an email to this contact first"],
      });
    }
    throw new HttpError(409, "email_taken", "A user with this email already exists");
  }
  return jsonOk(result.credentials, {
    status: result.created ? 201 : 200,
    headers: { "Cache-Control": "no-store" },
  });
});
