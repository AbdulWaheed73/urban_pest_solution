import { requireApiUser, uuidParam } from "@/lib/portal/api-auth";
import { markPaid } from "@/lib/portal/data/payroll";
import { getDb } from "@/lib/portal/db";
import { handleRoute, jsonError, jsonOk } from "@/lib/portal/http";
import { markPaidSchema } from "@/lib/portal/schemas/payroll";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ periodId: string }> };

export const POST = handleRoute(async (request: Request, ctx: Ctx) => {
  const user = await requireApiUser(request, "admin");
  const periodId = await uuidParam(ctx.params, "periodId", "Payroll period not found");
  // The note is optional: an empty body is fine, a malformed one is not.
  const text = await request.text();
  let raw: unknown = {};
  if (text.trim()) {
    try {
      raw = JSON.parse(text);
    } catch {
      return jsonError("invalid_json", "Request body must be valid JSON", 400);
    }
  }
  const parsed = markPaidSchema.safeParse(raw);
  if (!parsed.success) return jsonError("validation_error", "Invalid input", 400);
  return jsonOk({ period: await markPaid(getDb(), periodId, parsed.data, user) });
});
