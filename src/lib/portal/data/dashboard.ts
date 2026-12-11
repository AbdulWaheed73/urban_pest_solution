import { and, desc, eq, gte, isNull, lte, ne, or, like, sql } from "drizzle-orm";
import { ACTIVITY_PATTERNS, auditLabel, bucketWeek, entityHref, resolveSiteStatus, type SiteMapStatus, type WeekDay } from "../dashboard";
import { addDays, todayPk } from "../dates";
import type { Db } from "../db";
import { auditLog, users } from "../schema/auth";
import { clientPaymentSchedules, clients, sites } from "../schema/clients";
import { assignments, attendanceDays, employees, payrollPeriods } from "../schema/employees";
import { checkEvents, visits, type Verification } from "../schema/visits";
import type { ReceivablesSummary } from "../schemas/finance";
import { getReceivablesSummary } from "./client-finance";

export interface DashboardOnSite {
  visitId: string;
  employee: { id: string; fullName: string; photoKey: string | null; updatedAt: number };
  client: { id: string; name: string };
  site: { id: string; name: string };
  checkInAt: number | null;
  verification: Verification;
}

export interface DashboardToday {
  assignmentsActive: number;
  employeesExpected: number;
  checkedIn: number;
  present: number;
  notYetArrived: number;
  visitsToday: number;
  flaggedToday: number;
  rejectedToday: number;
}

export interface DashboardAttention {
  awaitingReview: number;
  disputed: number;
  autoClosedLast7d: number;
  openOver8h: number;
  unassignedEmployeesToday: number;
  /** Placeholder until sticker age tracking exists. */
  staleStickers: number;
}

export interface DashboardFinance extends ReceivablesSummary {
  dueNext7d: number;
  /** Sum of net pay over this month's draft payroll periods; null when none exist yet. */
  payrollDraftNet: number | null;
}

export interface DashboardSite {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  lat: number;
  lng: number;
  status: SiteMapStatus;
}

export interface DashboardActivity {
  id: string;
  action: string;
  label: string;
  actorEmail: string | null;
  entityType: string;
  entityId: string;
  href: string | null;
  createdAt: number;
}

export interface AdminDashboard {
  generatedAt: number;
  today: string;
  onSiteNow: { count: number; items: DashboardOnSite[] };
  todayStats: DashboardToday;
  attention: DashboardAttention;
  finance: DashboardFinance;
  sites: DashboardSite[];
  recentActivity: DashboardActivity[];
  weekTrend: WeekDay[];
  /** True when there are no clients at all: the UI shows the first-run checklist. */
  firstRun: boolean;
}

const HOURS_8 = 8 * 3_600_000;

// Hand-qualified: correlated subquery inside selects that join other tables.
const LATEST_CONFIRMATION = sql<string | null>`(select "vc"."action" from "visit_confirmations" "vc" where "vc"."visit_id" = "visits"."id" order by "vc"."created_at" desc, "vc"."id" desc limit 1)`;

function activeAssignmentToday(today: string) {
  return and(
    eq(assignments.isActive, true),
    lte(assignments.startDate, today),
    or(isNull(assignments.endDate), gte(assignments.endDate, today)),
    eq(sites.isActive, true),
    eq(employees.status, "active"),
  );
}

export async function getAdminDashboard(db: Db, opts: { today?: string; now?: number } = {}): Promise<AdminDashboard> {
  const now = opts.now ?? Date.now();
  const today = opts.today ?? todayPk(now);
  const weekStart = addDays(today, -6);
  const in7 = addDays(today, 7);
  const monthYear = Number(today.slice(0, 4));
  const monthNum = Number(today.slice(5, 7));

  const [
    onSiteRows,
    assignmentStats,
    notYetRows,
    visitStats,
    presentRows,
    attentionRow,
    unassignedRows,
    receivables,
    dueRows,
    payrollRows,
    siteRows,
    expectedSiteRows,
    visitedSiteRows,
    activityRows,
    weekVisitRows,
    weekPresentRows,
    clientCountRows,
  ] = await Promise.all([
    db
      .select({
        visitId: visits.id,
        verification: visits.verification,
        employeeId: employees.id,
        employeeName: employees.fullName,
        employeePhotoKey: employees.photoKey,
        employeeUpdatedAt: employees.updatedAt,
        clientId: clients.id,
        clientName: clients.name,
        siteId: sites.id,
        siteName: sites.name,
        checkInAt: checkEvents.serverTime,
      })
      .from(visits)
      .innerJoin(employees, eq(employees.id, visits.employeeId))
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .innerJoin(clients, eq(clients.id, sites.clientId))
      .leftJoin(checkEvents, eq(checkEvents.id, visits.checkInEventId))
      .where(eq(visits.status, "open"))
      .orderBy(checkEvents.serverTime)
      .limit(100),
    db
      .select({
        assignmentsActive: sql<number>`count(*)`.mapWith(Number),
        employeesExpected: sql<number>`count(distinct ${assignments.employeeId})`.mapWith(Number),
      })
      .from(assignments)
      .innerJoin(employees, eq(employees.id, assignments.employeeId))
      .innerJoin(sites, eq(sites.id, assignments.siteId))
      .where(activeAssignmentToday(today)),
    // Expected employees with no visit yet today.
    db
      .select({ n: sql<number>`count(distinct ${assignments.employeeId})`.mapWith(Number) })
      .from(assignments)
      .innerJoin(employees, eq(employees.id, assignments.employeeId))
      .innerJoin(sites, eq(sites.id, assignments.siteId))
      .where(
        and(
          activeAssignmentToday(today),
          sql`not exists (select 1 from "visits" "tv" where "tv"."employee_id" = "employees"."id" and "tv"."date" = ${today})`,
        ),
      ),
    db
      .select({
        visitsToday: sql<number>`count(*)`.mapWith(Number),
        checkedIn: sql<number>`count(distinct ${visits.employeeId})`.mapWith(Number),
        flaggedToday: sql<number>`coalesce(sum(case when ${visits.verification} = 'flagged' then 1 else 0 end), 0)`.mapWith(Number),
        rejectedToday: sql<number>`coalesce(sum(case when ${visits.verification} = 'rejected' then 1 else 0 end), 0)`.mapWith(Number),
      })
      .from(visits)
      .where(eq(visits.date, today)),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(attendanceDays)
      .where(and(eq(attendanceDays.date, today), eq(attendanceDays.status, "present"))),
    db
      .select({
        awaitingReview:
          sql<number>`coalesce(sum(case when ${visits.verification} = 'flagged' and ${visits.reviewedAt} is null then 1 else 0 end), 0)`.mapWith(Number),
        disputed:
          sql<number>`coalesce(sum(case when ${LATEST_CONFIRMATION} = 'dispute' and ${visits.verification} != 'rejected' then 1 else 0 end), 0)`.mapWith(Number),
        autoClosedLast7d:
          sql<number>`coalesce(sum(case when ${visits.status} = 'auto_closed' and ${visits.date} >= ${weekStart} then 1 else 0 end), 0)`.mapWith(Number),
      })
      .from(visits),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(employees)
      .where(
        and(
          eq(employees.status, "active"),
          lte(employees.joinedOn, today),
          or(isNull(employees.endedOn), gte(employees.endedOn, today)),
          sql`not exists (select 1 from "assignments" "ua" inner join "sites" "us" on "us"."id" = "ua"."site_id" where "ua"."employee_id" = "employees"."id" and "ua"."is_active" = 1 and "ua"."start_date" <= ${today} and ("ua"."end_date" is null or "ua"."end_date" >= ${today}) and "us"."is_active" = 1)`,
        ),
      ),
    getReceivablesSummary(db),
    db
      .select({
        n: sql<number>`coalesce(sum(max(0, ${clientPaymentSchedules.amount} - coalesce((select sum("p"."amount") from "client_payments" "p" where "p"."schedule_id" = "client_payment_schedules"."id"), 0))), 0)`.mapWith(
          Number,
        ),
      })
      .from(clientPaymentSchedules)
      .innerJoin(clients, eq(clients.id, clientPaymentSchedules.clientId))
      .where(
        and(
          eq(clients.status, "active"),
          ne(clientPaymentSchedules.status, "paid"),
          gte(clientPaymentSchedules.dueDate, today),
          lte(clientPaymentSchedules.dueDate, in7),
        ),
      ),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number), net: sql<number>`coalesce(sum(${payrollPeriods.netPay}), 0)`.mapWith(Number) })
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.year, monthYear), eq(payrollPeriods.month, monthNum), eq(payrollPeriods.status, "draft"))),
    db
      .select({
        id: sites.id,
        name: sites.name,
        lat: sites.lat,
        lng: sites.lng,
        clientId: clients.id,
        clientName: clients.name,
      })
      .from(sites)
      .innerJoin(clients, eq(clients.id, sites.clientId))
      .where(and(eq(sites.isActive, true), eq(clients.status, "active")))
      .orderBy(clients.name, sites.name)
      .limit(500),
    db
      .selectDistinct({ siteId: assignments.siteId })
      .from(assignments)
      .innerJoin(employees, eq(employees.id, assignments.employeeId))
      .innerJoin(sites, eq(sites.id, assignments.siteId))
      .where(activeAssignmentToday(today)),
    db.selectDistinct({ siteId: visits.siteId }).from(visits).where(eq(visits.date, today)),
    db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        createdAt: auditLog.createdAt,
        actorEmail: users.email,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.actorUserId))
      .where(or(...ACTIVITY_PATTERNS.map((p) => like(auditLog.action, p))))
      .orderBy(desc(auditLog.createdAt))
      .limit(10),
    db
      .select({
        date: visits.date,
        visits: sql<number>`count(*)`.mapWith(Number),
        flagged: sql<number>`coalesce(sum(case when ${visits.verification} = 'flagged' then 1 else 0 end), 0)`.mapWith(Number),
      })
      .from(visits)
      .where(and(gte(visits.date, weekStart), lte(visits.date, today)))
      .groupBy(visits.date),
    db
      .select({ date: attendanceDays.date, present: sql<number>`count(*)`.mapWith(Number) })
      .from(attendanceDays)
      .where(and(gte(attendanceDays.date, weekStart), lte(attendanceDays.date, today), eq(attendanceDays.status, "present")))
      .groupBy(attendanceDays.date),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(clients),
  ]);

  // Open visits that began more than 8 h ago. Separate from the aggregate above: it needs the check-in event time.
  const cutoff = now - HOURS_8;
  const openOver8h = onSiteRows.filter((r) => r.checkInAt !== null && r.checkInAt < cutoff).length;

  const onSiteSites = new Set(onSiteRows.map((r) => r.siteId));
  const visitedSites = new Set(visitedSiteRows.map((r) => r.siteId));
  const expectedSites = new Set(expectedSiteRows.map((r) => r.siteId));

  const a = assignmentStats[0];
  const v = visitStats[0];
  const att = attentionRow[0];
  const payroll = payrollRows[0];

  return {
    generatedAt: now,
    today,
    onSiteNow: {
      count: onSiteRows.length,
      items: onSiteRows.map((r) => ({
        visitId: r.visitId,
        employee: { id: r.employeeId, fullName: r.employeeName, photoKey: r.employeePhotoKey, updatedAt: r.employeeUpdatedAt },
        client: { id: r.clientId, name: r.clientName },
        site: { id: r.siteId, name: r.siteName },
        checkInAt: r.checkInAt,
        verification: r.verification,
      })),
    },
    todayStats: {
      assignmentsActive: a?.assignmentsActive ?? 0,
      employeesExpected: a?.employeesExpected ?? 0,
      checkedIn: v?.checkedIn ?? 0,
      present: presentRows[0]?.n ?? 0,
      notYetArrived: notYetRows[0]?.n ?? 0,
      visitsToday: v?.visitsToday ?? 0,
      flaggedToday: v?.flaggedToday ?? 0,
      rejectedToday: v?.rejectedToday ?? 0,
    },
    attention: {
      awaitingReview: att?.awaitingReview ?? 0,
      disputed: att?.disputed ?? 0,
      autoClosedLast7d: att?.autoClosedLast7d ?? 0,
      openOver8h,
      unassignedEmployeesToday: unassignedRows[0]?.n ?? 0,
      staleStickers: 0,
    },
    finance: {
      ...receivables,
      dueNext7d: dueRows[0]?.n ?? 0,
      payrollDraftNet: payroll && payroll.n > 0 ? payroll.net : null,
    },
    sites: siteRows.map((s) => ({
      ...s,
      status: resolveSiteStatus({
        onSite: onSiteSites.has(s.id),
        visitedToday: visitedSites.has(s.id),
        expected: expectedSites.has(s.id),
      }),
    })),
    recentActivity: activityRows.map((r) => ({
      id: r.id,
      action: r.action,
      label: auditLabel(r.action),
      actorEmail: r.actorEmail,
      entityType: r.entityType,
      entityId: r.entityId,
      href: entityHref(r.entityType, r.entityId),
      createdAt: r.createdAt,
    })),
    weekTrend: bucketWeek(today, weekVisitRows, weekPresentRows),
    firstRun: (clientCountRows[0]?.n ?? 0) === 0,
  };
}
