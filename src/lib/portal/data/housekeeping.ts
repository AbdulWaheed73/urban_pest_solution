import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { audit } from "../audit";
import { todayPk } from "../dates";
import type { Db } from "../db";
import {
  autoCloseDurationMin,
  LOGIN_ATTEMPT_RETENTION_MS,
  MAX_OPEN_MS,
} from "../jobs/auto-close-rules";
import { clientPaymentSchedules } from "../schema/clients";
import { loginAttempts, sessions } from "../schema/auth";
import { checkEvents, visits } from "../schema/visits";
import { reDeriveAttendanceForDay, runDailyAttendance } from "./attendance";
import { recomputeScheduleStatuses } from "./client-finance";

// auth.ts imports "server-only", which the Worker entry bundle cannot resolve, so the two purges
// are inlined here (same statements as purgeExpiredSessions / purgeLoginAttempts in auth.ts).
async function purgeExpiredSessions(db: Db, now: number): Promise<void> {
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
}
async function purgeLoginAttempts(db: Db, olderThanMs: number, now: number): Promise<void> {
  await db.delete(loginAttempts).where(lt(loginAttempts.at, now - olderThanMs));
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

export async function autoCloseStaleVisits(
  db: Db,
  now: number = Date.now(),
  maxOpenMs: number = MAX_OPEN_MS,
): Promise<{ closed: string[] }> {
  const stale = await db
    .select({
      id: visits.id,
      employeeId: visits.employeeId,
      date: visits.date,
      inTime: checkEvents.serverTime,
    })
    .from(visits)
    .innerJoin(checkEvents, eq(checkEvents.id, visits.checkInEventId))
    .where(and(eq(visits.status, "open"), lt(checkEvents.serverTime, now - maxOpenMs)));

  const closed: Array<(typeof stale)[number]> = [];
  for (const v of stale) {
    // `status = 'open'` in the WHERE makes a concurrent check-out or a re-run a no-op.
    const updated = await db
      .update(visits)
      .set({
        status: "auto_closed",
        durationMin: autoCloseDurationMin(v.inTime, now, maxOpenMs),
        verification: sql`CASE WHEN ${visits.verification} = 'rejected' THEN 'rejected' ELSE 'flagged' END`,
      })
      .where(and(eq(visits.id, v.id), eq(visits.status, "open")))
      .returning({ id: visits.id });
    if (updated.length === 0) continue;
    closed.push(v);
    await audit(db, {
      actorUserId: null,
      action: "visit.auto_closed",
      entityType: "visit",
      entityId: v.id,
      diff: { checkedInAt: v.inTime, durationMin: autoCloseDurationMin(v.inTime, now, maxOpenMs) },
    });
  }
  for (const v of closed) await reDeriveAttendanceForDay(db, v.employeeId, v.date);
  return { closed: closed.map((v) => v.id) };
}

export async function markOverdueSchedules(db: Db, today: string = todayPk()): Promise<{ clientsTouched: number }> {
  const rows = await db
    .selectDistinct({ clientId: clientPaymentSchedules.clientId })
    .from(clientPaymentSchedules)
    .where(
      and(
        inArray(clientPaymentSchedules.status, ["scheduled", "partial"]),
        lt(clientPaymentSchedules.dueDate, today),
      ),
    );
  for (const r of rows) await recomputeScheduleStatuses(db, r.clientId, today);
  return { clientsTouched: rows.length };
}

export interface DailyJobsSummary {
  today: string;
  attendance: Awaited<ReturnType<typeof runDailyAttendance>> | null;
  overdue: { clientsTouched: number } | null;
  errors: string[];
}

export async function runDailyJobs(
  db: Db,
  opts: { today?: string; now?: number } = {},
): Promise<DailyJobsSummary> {
  const today = opts.today ?? todayPk();
  const now = opts.now ?? Date.now();
  const summary: DailyJobsSummary = { today, attendance: null, overdue: null, errors: [] };
  const step = async <T>(name: string, fn: () => Promise<T>): Promise<T | null> => {
    try {
      return await fn();
    } catch (err) {
      summary.errors.push(`${name}: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  };
  summary.attendance = await step("attendance", () => runDailyAttendance(db, today));
  summary.overdue = await step("overdue", () => markOverdueSchedules(db, today));
  await step("purgeSessions", () => purgeExpiredSessions(db, now));
  await step("purgeLoginAttempts", () => purgeLoginAttempts(db, LOGIN_ATTEMPT_RETENTION_MS, now));
  return summary;
}

export async function runAutoCloseJob(db: Db, now: number = Date.now()): Promise<{ closed: string[] }> {
  return autoCloseStaleVisits(db, now);
}
