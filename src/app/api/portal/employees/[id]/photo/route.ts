import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { getEmployee, setEmployeePhotoKey } from "@/lib/portal/data/employees";
import { getBindings } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { detectImageType } from "@/lib/portal/images";
import { PHOTO_MAX_BYTES } from "@/lib/portal/schemas/employees";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const employee = await getEmployee(id);
  if (!employee) throw new HttpError(404, "not_found", "Employee not found");

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > PHOTO_MAX_BYTES + 64 * 1024) {
    throw new HttpError(413, "file_too_large", "Photo must be 2 MB or smaller");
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
  if (file.size > PHOTO_MAX_BYTES) {
    throw new HttpError(413, "file_too_large", "Photo must be 2 MB or smaller", {
      file: ["Photo must be 2 MB or smaller"],
    });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) {
    throw new HttpError(415, "unsupported_type", "Photo must be a PNG, JPEG or WEBP image", {
      file: ["Photo must be a PNG, JPEG or WEBP image"],
    });
  }

  const { FILES } = getBindings();
  const key = `employees/${id}/photo.${type.ext}`;
  await FILES.put(key, bytes, { httpMetadata: { contentType: type.mime } });
  if (employee.photoKey && employee.photoKey !== key) await FILES.delete(employee.photoKey);
  await setEmployeePhotoKey(id, key, user);

  const updated = await getEmployee(id);
  return jsonOk(updated);
});

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await uuidParam(ctx.params, "id", "Employee not found");
  const employee = await getEmployee(id);
  if (!employee) throw new HttpError(404, "not_found", "Employee not found");
  if (employee.photoKey) {
    await getBindings().FILES.delete(employee.photoKey);
    await setEmployeePhotoKey(id, null, user);
  }
  return jsonOk(await getEmployee(id));
});
