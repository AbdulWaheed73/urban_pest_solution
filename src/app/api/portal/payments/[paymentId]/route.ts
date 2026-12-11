import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { deletePayment, updatePayment } from "@/lib/portal/data/client-finance";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { paymentUpdateSchema } from "@/lib/portal/schemas/finance";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ paymentId: string }> };

const parseId = (ctx: Ctx) => uuidParam(ctx.params, "paymentId", "Payment not found");

export const PATCH = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await parseId(ctx);
  const parsed = await parseJson(request, paymentUpdateSchema);
  if ("response" in parsed) return parsed.response;
  const updated = await updatePayment(id, parsed.data, user);
  if (!updated) throw new HttpError(404, "not_found", "Payment not found");
  return jsonOk(updated);
});

export const DELETE = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const id = await parseId(ctx);
  if (!(await deletePayment(id, user))) throw new HttpError(404, "not_found", "Payment not found");
  return jsonOk({ ok: true });
});
