import { z } from "zod";
import { runAutoCloseJob } from "@/lib/portal/data/housekeeping";
import { getBindings, getDb } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { constantTimeEqual } from "@/lib/portal/tokens";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ now: z.number().int().positive().optional() });

/** Auto-close visits open > 14h. Header-secret only; wrong or missing secret is a 404. `{ now }` (ms) is for testing. */
export const POST = handleRoute(async (request: Request) => {
  const env = getBindings();
  const given = request.headers.get("x-cron-secret") ?? "";
  if (!env.CRON_SECRET || !constantTimeEqual(given, env.CRON_SECRET)) {
    throw new HttpError(404, "not_found", "Not found");
  }
  let raw: unknown = {};
  const text = await request.text();
  if (text.trim()) {
    try {
      raw = JSON.parse(text);
    } catch {
      throw new HttpError(400, "invalid_json", "Request body must be valid JSON");
    }
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, "validation_error", "Invalid now");
  return jsonOk(await runAutoCloseJob(getDb(), parsed.data.now));
});
