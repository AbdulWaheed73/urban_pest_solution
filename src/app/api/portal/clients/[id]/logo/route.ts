import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getClient, setClientLogoKey } from "@/lib/portal/data/clients";
import { getBindings } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { detectImageType } from "@/lib/portal/images";
import { LOGO_MAX_BYTES } from "@/lib/portal/schemas/clients";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Client not found");
  const client = await getClient(id);
  if (!client) throw new HttpError(404, "not_found", "Client not found");

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > LOGO_MAX_BYTES + 64 * 1024) {
    throw new HttpError(413, "file_too_large", "Logo must be 2 MB or smaller");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "invalid_form", "Expected multipart form data");
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new HttpError(400, "validation_error", "Choose an image file", { file: ["Choose an image file"] });
  }
  if (file.size > LOGO_MAX_BYTES) {
    throw new HttpError(413, "file_too_large", "Logo must be 2 MB or smaller", {
      file: ["Logo must be 2 MB or smaller"],
    });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) {
    throw new HttpError(415, "unsupported_type", "Logo must be a PNG, JPEG or WEBP image", {
      file: ["Logo must be a PNG, JPEG or WEBP image"],
    });
  }

  const { FILES } = getBindings();
  const key = `clients/${id}/logo.${type.ext}`;
  await FILES.put(key, bytes, { httpMetadata: { contentType: type.mime } });
  if (client.logoKey && client.logoKey !== key) await FILES.delete(client.logoKey);
  await setClientLogoKey(id, key, user);

  const updated = await getClient(id);
  return jsonOk(updated);
});

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Client not found");
  const client = await getClient(id);
  if (!client) throw new HttpError(404, "not_found", "Client not found");
  if (client.logoKey) {
    await getBindings().FILES.delete(client.logoKey);
    await setClientLogoKey(id, null, user);
  }
  return jsonOk(await getClient(id));
});
