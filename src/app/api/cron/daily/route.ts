import { z } from "zod";
import { runDailyJobs } from "@/lib/portal/data/housekeeping";
import { getBindings, getDb } from "@/lib/portal/db";
import { todayPk } from "@/lib/portal/dates";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { realDateSchema } from "@/lib/portal/schemas/attendance";
import { constantTimeEqual } from "@/lib/portal/tokens";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ date: realDateSchema.optional() });

/**
 * Daily jobs (attendance derivation for a PKT date, overdue schedules, session/login-attempt purge).
 * Header-secret only, no session (cron has none). Wrong or missing secret is a 404 so the route is
 * not discoverable.
 */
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
  if (!parsed.success) throw new HttpError(400, "validation_error", "Invalid date");
  const summary = await runDailyJobs(getDb(), { today: parsed.data.date ?? todayPk() });
  return jsonOk(summary);
});
