import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getPhotoForAccess } from "@/lib/portal/data/visits";
import { getBindings, getDb } from "@/lib/portal/db";
import { HttpError, handleRoute } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ photoId: string }> };

/** SPEC section 6: admin all; employee own photos; client photos of visits on their sites. */
export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, ["admin", "client", "employee"]);
  const id = await uuidParam(ctx.params, "photoId", "Photo not found");
  const photo = await getPhotoForAccess(getDb(), id);
  if (!photo) throw new HttpError(404, "not_found", "Photo not found");

  const allowed =
    user.role === "admin" ||
    (user.role === "employee" && !!user.employeeId && photo.employeeId === user.employeeId) ||
    (user.role === "client" && !!user.clientId && photo.clientId === user.clientId);
  if (!allowed) throw new HttpError(403, "forbidden", "You do not have access to this photo");

  const size = new URL(request.url).searchParams.get("size");
  const { FILES } = getBindings();
  let object = size === "thumb" && photo.thumbKey ? await FILES.get(photo.thumbKey) : null;
  if (!object) object = await FILES.get(photo.r2Key);
  if (!object) throw new HttpError(404, "not_found", "Photo is missing from storage");

  return new Response(object.body, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(object.size),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
