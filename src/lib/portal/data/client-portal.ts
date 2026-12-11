import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { addDays } from "../dates";
import type { Db } from "../db";
import { clients, sites } from "../schema/clients";
import { employees } from "../schema/employees";
import { visits, type Verification } from "../schema/visits";
import type { ClientStaffGroup } from "../schemas/assignments";
import { listAssignedStaffForClient } from "./assignments";

export interface ClientDashboard {
  client: { id: string; name: string; logoKey: string | null };
  stats: {
    sites: number;
    activeSites: number;
    staffToday: number;
    visitsThisMonth: number;
    awaitingConfirmation: number;
  };
  todayOnSite: Array<{
    visitId: string;
    site: { id: string; name: string };
    employee: { id: string; fullName: string; designation: string | null; photoKey: string | null };
    checkInAt: number | null;
    status: "open";
  }>;
  recentVisits: Array<{
    id: string;
    date: string;
    site: { id: string; name: string };
    employee: { id: string; fullName: string };
    checkInAt: number | null;
    checkOutAt: number | null;
    verification: Verification;
    inPhotoId: string | null;
  }>;
}

export interface ClientSite {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
  activeStaffCount: number;
  lastVisitAt: number | null;
  lastVisitDate: string | null;
  staff: Array<{ employeeId: string; fullName: string; hasPhoto: boolean }>;
}

const n = sql<number>`count(*)`.mapWith(Number);

/** Everything is scoped to `clientId`; callers pass the signed-in user's own client id. */
export async function getClientDashboard(
  db: Db,
  clientId: string,
  today: string,
): Promise<ClientDashboard | null> {
  const [client] = await db
    .select({ id: clients.id, name: clients.name, logoKey: clients.logoKey })
    .from(clients)
    .where(eq(clients.id, clientId))
    .limit(1);
  if (!client) return null;

  const monthStart = `${today.slice(0, 7)}-01`;
  const since30 = addDays(today, -30);
  const inEvent = sql<number | null>`(select ce."server_time" from "check_events" ce where ce."id" = "visits"."check_in_event_id")`;
  const outEvent = sql<number | null>`(select ce."server_time" from "check_events" ce where ce."id" = "visits"."check_out_event_id")`;
  const inPhoto = sql<string | null>`(select ce."photo_id" from "check_events" ce where ce."id" = "visits"."check_in_event_id")`;

  const [siteStats, month, awaiting, staffGroups, open, recent] = await Promise.all([
    db
      .select({
        total: n,
        active: sql<number>`coalesce(sum(case when ${sites.isActive} = 1 then 1 else 0 end), 0)`.mapWith(Number),
      })
      .from(sites)
      .where(eq(sites.clientId, clientId)),
    db
      .select({ n })
      .from(visits)
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .where(and(eq(sites.clientId, clientId), gte(visits.date, monthStart), sql`${visits.date} <= ${today}`)),
    db
      .select({ n })
      .from(visits)
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .where(
        and(
          eq(sites.clientId, clientId),
          gte(visits.date, since30),
          sql`${visits.status} <> 'open'`,
          sql`not exists (select 1 from "visit_confirmations" vc where vc."visit_id" = "visits"."id")`,
        ),
      ),
    listAssignedStaffForClient(db, clientId, today),
    db
      .select({
        visitId: visits.id,
        siteId: sites.id,
        siteName: sites.name,
        employeeId: employees.id,
        fullName: employees.fullName,
        designation: employees.designation,
        photoKey: employees.photoKey,
        checkInAt: inEvent,
      })
      .from(visits)
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .innerJoin(employees, eq(employees.id, visits.employeeId))
      .where(and(eq(sites.clientId, clientId), eq(visits.date, today), eq(visits.status, "open")))
      .orderBy(asc(sites.name), asc(employees.fullName)),
    db
      .select({
        id: visits.id,
        date: visits.date,
        siteId: sites.id,
        siteName: sites.name,
        employeeId: employees.id,
        fullName: employees.fullName,
        verification: visits.verification,
        checkInAt: inEvent,
        checkOutAt: outEvent,
        inPhotoId: inPhoto,
      })
      .from(visits)
      .innerJoin(sites, eq(sites.id, visits.siteId))
      .innerJoin(employees, eq(employees.id, visits.employeeId))
      .where(and(eq(sites.clientId, clientId), sql`${visits.status} <> 'open'`))
      .orderBy(desc(visits.date), desc(visits.createdAt))
      .limit(5),
  ]);

  const staffIds = new Set(staffGroups.flatMap((g) => g.staff.map((s) => s.employeeId)));
  return {
    client,
    stats: {
      sites: siteStats[0]?.total ?? 0,
      activeSites: siteStats[0]?.active ?? 0,
      staffToday: staffIds.size,
      visitsThisMonth: month[0]?.n ?? 0,
      awaitingConfirmation: awaiting[0]?.n ?? 0,
    },
    todayOnSite: open.map((r) => ({
      visitId: r.visitId,
      site: { id: r.siteId, name: r.siteName },
      employee: { id: r.employeeId, fullName: r.fullName, designation: r.designation, photoKey: r.photoKey },
      checkInAt: r.checkInAt,
      status: "open" as const,
    })),
    recentVisits: recent.map((r) => ({
      id: r.id,
      date: r.date,
      site: { id: r.siteId, name: r.siteName },
      employee: { id: r.employeeId, fullName: r.fullName },
      checkInAt: r.checkInAt,
      checkOutAt: r.checkOutAt,
      verification: r.verification,
      inPhotoId: r.inPhotoId,
    })),
  };
}

export async function listClientSites(
  db: Db,
  clientId: string,
  today: string,
): Promise<ClientSite[]> {
  const [rows, groups] = await Promise.all([
    db
      .select({
        id: sites.id,
        name: sites.name,
        address: sites.address,
        isActive: sites.isActive,
        lastVisitDate: sql<string | null>`(select max(v."date") from "visits" v where v."site_id" = "sites"."id")`,
        lastVisitAt: sql<
          number | null
        >`(select max(ce."server_time") from "check_events" ce inner join "visits" v on v."check_in_event_id" = ce."id" where v."site_id" = "sites"."id")`,
      })
      .from(sites)
      .where(eq(sites.clientId, clientId))
      .orderBy(desc(sites.isActive), asc(sites.name), asc(sites.id)),
    listAssignedStaffForClient(db, clientId, today),
  ]);
  return rows.map((r) => {
    const staff = groups.find((g) => g.site.id === r.id)?.staff ?? [];
    return {
      ...r,
      activeStaffCount: staff.length,
      staff: staff.map((s) => ({ employeeId: s.employeeId, fullName: s.fullName, hasPhoto: !!s.photoKey })),
    };
  });
}

export async function listClientStaff(db: Db, clientId: string, today: string): Promise<ClientStaffGroup[]> {
  return listAssignedStaffForClient(db, clientId, today);
}
