import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getClient } from "@/lib/portal/data/clients";
import { getBindings } from "@/lib/portal/db";
import { HttpError, handleRoute } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ clientId: string }> };

/** Admin: any client logo. Client: their own only (a mismatch is a 404, not a hint that it exists). */
export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, ["admin", "client"]);
  const clientId = await uuidParam(ctx.params, "clientId", "Logo not found");
  if (user.role === "client" && user.clientId !== clientId) {
    throw new HttpError(404, "not_found", "Logo not found");
  }
  const client = await getClient(clientId);
  if (!client?.logoKey) throw new HttpError(404, "not_found", "Logo not found");

  const object = await getBindings().FILES.get(client.logoKey);
  if (!object) throw new HttpError(404, "not_found", "Logo not found");

  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
      "Content-Length": String(object.size),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
