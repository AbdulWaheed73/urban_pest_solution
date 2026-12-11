import { z } from "zod";
import { requireApiUser } from "@/lib/portal/api-auth";
import { getBindings } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { processPhoto } from "@/lib/portal/photo-processor";
import { constantTimeEqual } from "@/lib/portal/tokens";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ photoId: z.string().min(1), checkEventId: z.string().min(1) });

/**
 * DEV ONLY: runs the queue consumer's processor inline (the queue does not run under `next dev`).
 * 404 in production; needs the `x-cron-secret` header (CRON_SECRET) and an admin session.
 * B8 reuses this guard pattern for the cron endpoint.
 */
export const POST = handleRoute(async (request: Request) => {
  if (process.env.NODE_ENV === "production") throw new HttpError(404, "not_found", "Not found");
  const env = getBindings();
  const given = request.headers.get("x-cron-secret") ?? "";
  if (!env.CRON_SECRET || !constantTimeEqual(given, env.CRON_SECRET)) {
    throw new HttpError(404, "not_found", "Not found");
  }
  await requireApiUser(request, "admin");
  const parsed = await parseJson(request, bodySchema);
  if ("response" in parsed) return parsed.response;
  const outcome = await processPhoto(
    { type: "photo.process", photoId: parsed.data.photoId, checkEventId: parsed.data.checkEventId },
    env,
  );
  return jsonOk({ outcome });
});
