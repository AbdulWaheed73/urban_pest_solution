/** Pure helpers for the admin dashboard. No server imports: shared by the data layer, the UI and tests. */
import { addDays } from "./dates";

const TZ = "Asia/Karachi";
const HOUR_FMT = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TZ });
const LONG_DATE_FMT = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: TZ,
});

/** Hour of day (0-23) in Asia/Karachi. */
export function pkHour(now: number): number {
  return Number(HOUR_FMT.format(new Date(now))) % 24;
}

export function greetingForHour(hour: number): "Good morning" | "Good afternoon" | "Good evening" {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "owner@example.com" -> "Owner"; "ali.raza+x@..." -> "Ali"; empty -> "Admin". */
export function displayName(email: string | null | undefined): string {
  const local = (email ?? "").split("@")[0] ?? "";
  const first = local.split(/[._+\-\d]+/).find(Boolean);
  if (!first || first.length < 2) return "Admin";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

/** "Saturday, 28 November 2026" in Asia/Karachi. */
export function longPkDate(now: number): string {
  return LONG_DATE_FMT.format(new Date(now)).replace(",", "");
}

export type SiteMapStatus = "on_site" | "visited_today" | "expected" | "idle";

/** on site wins over visited, visited over expected, expected over idle. */
export function resolveSiteStatus(flags: { onSite: boolean; visitedToday: boolean; expected: boolean }): SiteMapStatus {
  if (flags.onSite) return "on_site";
  if (flags.visitedToday) return "visited_today";
  if (flags.expected) return "expected";
  return "idle";
}

export const SITE_STATUS_LABEL: Record<SiteMapStatus, string> = {
  on_site: "On site",
  visited_today: "Visited today",
  expected: "Expected",
  idle: "Idle",
};

export interface WeekDay {
  date: string;
  visits: number;
  flagged: number;
  present: number;
}

/** Last 7 calendar days ending `today` (oldest first); days with no rows are zero-filled. */
export function bucketWeek(
  today: string,
  visitRows: Array<{ date: string; visits: number; flagged: number }>,
  presentRows: Array<{ date: string; present: number }>,
): WeekDay[] {
  const v = new Map(visitRows.map((r) => [r.date, r]));
  const p = new Map(presentRows.map((r) => [r.date, r.present]));
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const row = v.get(date);
    return { date, visits: row?.visits ?? 0, flagged: row?.flagged ?? 0, present: p.get(date) ?? 0 };
  });
}

/** Short weekday ("Mon") of an ISO date, no timezone drift. */
export function weekdayShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
}

const AUDIT_LABELS: Record<string, string> = {
  "client.create": "Added a client",
  "client.update": "Updated a client",
  "client.activate": "Activated a client",
  "client.deactivate": "Deactivated a client",
  "client.contact.create": "Added a client contact",
  "client.login_created": "Created a client login",
  "client.login_reset": "Reset a client password",
  "employee.create": "Added an employee",
  "employee.update": "Updated an employee",
  "employee.salary_changed": "Changed an employee salary",
  "employee.device_reset": "Reset an employee device",
  "employee.login_created": "Created an employee login",
  "employee.login_reset": "Reset an employee password",
  "attendance.override": "Overrode an attendance day",
  "visit.check_in": "Technician checked in",
  "visit.check_out": "Technician checked out",
  "visit.client_confirmed": "Client confirmed a visit",
  "visit.client_disputed": "Client disputed a visit",
  "payroll.adjustment_add": "Added a payroll adjustment",
  "payroll.adjustment_delete": "Removed a payroll adjustment",
  "visit.noted": "Added a note to a visit",
  "visit.auto_closed": "Visit auto-closed",
  "visit.approved": "Approved a visit",
  "visit.rejected": "Rejected a visit",
  "visit.review": "Reviewed a visit",
  "payroll.stale": "Payroll period needs a refresh",
  "payroll.finalize": "Finalised a payroll period",
  "payroll.paid": "Marked payroll as paid",
  "payroll.reopen": "Reopened a payroll period",
};

/** Audit actions the dashboard feed shows (SQL LIKE patterns). */
export const ACTIVITY_PATTERNS = ["visit.%", "client.%", "employee.%", "payroll.%", "attendance.override"] as const;

/** "client.create" -> "Added a client"; unknown codes become "Visit review approved". */
export function auditLabel(action: string): string {
  const known = AUDIT_LABELS[action];
  if (known) return known;
  const words = action.replace(/[._]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Activity";
}

/** Admin route for an audited entity, or null when there is no sensible page. */
export function entityHref(entityType: string, entityId: string): string | null {
  switch (entityType) {
    case "client":
      return `/admin/clients/${entityId}`;
    case "employee":
      return `/admin/employees/${entityId}`;
    case "visit":
      return `/admin/visits/${entityId}`;
    case "site":
      return `/admin/sites/${entityId}/qr`;
    default:
      return null;
  }
}

/** Minutes between two instants, never negative. */
export function elapsedMinutes(since: number, now: number): number {
  return Math.max(0, Math.floor((now - since) / 60_000));
}

export interface AttentionCounts {
  awaitingReview: number;
  disputed: number;
  autoClosedLast7d: number;
  openOver8h: number;
  unassignedEmployeesToday: number;
}

/** Items that need the owner, in priority order, zero counts dropped. */
export function attentionItems(a: AttentionCounts): Array<{ key: string; label: string; count: number; href: string }> {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return [
    { key: "review", count: a.awaitingReview, label: `${plural(a.awaitingReview, "visit", "visits")} awaiting review`, href: "/admin/visits?verification=flagged" },
    // The visits list has no confirmation filter yet, so disputes link to the full list.
    { key: "disputed", count: a.disputed, label: plural(a.disputed, "dispute", "disputes") + " from clients", href: "/admin/visits" },
    { key: "open8h", count: a.openOver8h, label: `${plural(a.openOver8h, "visit", "visits")} open over 8 h`, href: "/admin/visits?status=open" },
    { key: "auto", count: a.autoClosedLast7d, label: `${plural(a.autoClosedLast7d, "visit", "visits")} auto-closed this week`, href: "/admin/visits?status=auto_closed" },
    { key: "unassigned", count: a.unassignedEmployeesToday, label: `${plural(a.unassignedEmployeesToday, "employee", "employees")} unassigned today`, href: "/admin/assignments?status=active" },
  ].filter((i) => i.count > 0);
}
