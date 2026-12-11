/**
 * Cron dispatcher. Cron expressions are UTC and declared in wrangler.jsonc.
 * No Next request context here: `env` is passed straight to `getDb`.
 */
import { runAutoCloseJob, runDailyJobs } from "@/lib/portal/data/housekeeping";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";

export const CRON_AUTO_CLOSE = "*/15 * * * *";
export const CRON_DAILY = "30 18 * * *"; // 23:30 Asia/Karachi

export async function handleScheduled(
  controller: ScheduledController,
  env: CloudflareEnv,
  _ctx: ExecutionContext,
): Promise<void> {
  switch (controller.cron) {
    case CRON_AUTO_CLOSE: {
      const summary = await runAutoCloseJob(getDb(env));
      console.log(JSON.stringify({ cron: controller.cron, job: "auto-close", ...summary }));
      return;
    }
    case CRON_DAILY: {
      const summary = await runDailyJobs(getDb(env), { today: todayPk() });
      console.log(JSON.stringify({ cron: controller.cron, job: "daily", ...summary }));
      return;
    }
    default:
      console.warn(JSON.stringify({ cron: controller.cron, job: "unknown" }));
  }
}
