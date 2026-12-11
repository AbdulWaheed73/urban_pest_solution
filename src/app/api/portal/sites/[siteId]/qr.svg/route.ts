import QRCode from "qrcode";
import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getSiteQrPayload } from "@/lib/portal/data/sites";
import { HttpError, handleRoute } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ siteId: string }> };

/** SVG (not PNG): `QRCode.toBuffer` is Node-only and this runs on Workers. */
export const GET = handleRoute(async (request: Request, ctx: Ctx) => {
  await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "siteId", "Site not found");
  const payload = await getSiteQrPayload(id);
  if (!payload) throw new HttpError(404, "not_found", "Site not found");
  const svg = await QRCode.toString(payload, { type: "svg", errorCorrectionLevel: "M", margin: 1 });
  return new Response(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "private, no-store",
    },
  });
});
