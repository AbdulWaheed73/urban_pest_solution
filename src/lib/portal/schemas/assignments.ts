import { z } from "zod";
import { ASSIGNMENT_STATUSES, type AssignmentStatus } from "../assignments";

export { ASSIGNMENT_STATUSES, type AssignmentStatus };

export const ASSIGNMENT_STATUS_FILTERS = ["active", "upcoming", "ended", "inactive", "all"] as const;
export type AssignmentStatusFilter = (typeof ASSIGNMENT_STATUS_FILTERS)[number];

export const ASSIGNMENT_LIST_SORT_KEYS = ["employee", "client", "site", "startDate", "endDate"] as const;

export const NOTES_MAX = 500;

function isRealIsoDate(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine(isRealIsoDate, "Not a real calendar date");

/** Blank / null / omitted -> null; otherwise a valid date. */
const optionalDate = z
  .union([z.string(), z.null()])
  .transform((v) => (v ?? "").trim())
  .pipe(z.union([z.literal(""), dateField]))
  .transform((v) => (v === "" ? null : v));

const notesField = z
  .union([z.string(), z.null()])
  .transform((v) => (v ?? "").trim())
  .pipe(z.string().max(NOTES_MAX, `Notes must be at most ${NOTES_MAX} characters`))
  .transform((v) => (v === "" ? null : v));

function checkDates(v: { startDate?: string; endDate?: string | null }, ctx: z.RefinementCtx) {
  if (v.startDate && v.endDate && v.endDate < v.startDate) {
    ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date cannot be before the start date" });
  }
}

export const assignmentSchema = z
  .object({
    employeeId: z.string().uuid("Select an employee"),
    siteId: z.string().uuid("Select a site"),
    startDate: dateField,
    endDate: optionalDate.optional(),
    notes: notesField.optional(),
  })
  .superRefine(checkDates);

/** PATCH body: dates and notes only (employee/site are fixed once assigned). */
export const assignmentUpdateSchema = z
  .object({
    startDate: dateField.optional(),
    endDate: optionalDate.optional(),
    notes: notesField.optional(),
  })
  .superRefine(checkDates);

export const assignmentEndSchema = z.object({ endDate: dateField.optional() });
export const assignmentStatusBodySchema = z.object({ isActive: z.boolean() });

export type AssignmentFormInput = z.input<typeof assignmentSchema>;
export type AssignmentFormValues = z.output<typeof assignmentSchema>;
export type AssignmentUpdateValues = z.output<typeof assignmentUpdateSchema>;

/** Row shape of every admin assignments endpoint. */
export interface AssignmentRow {
  id: string;
  employee: { id: string; fullName: string; photoKey: string | null; designation: string | null };
  site: { id: string; name: string; address: string };
  client: { id: string; name: string };
  startDate: string;
  endDate: string | null;
  notes: string | null;
  isActive: boolean;
  status: AssignmentStatus;
}

export interface AssignmentSummary {
  date: string;
  activeToday: number;
  upcoming: number;
  unassignedEmployees: number;
}

/** `GET /api/portal/client/staff` shape. */
export interface ClientStaffGroup {
  site: { id: string; name: string };
  staff: Array<{
    employeeId: string;
    fullName: string;
    designation: string | null;
    photoKey: string | null;
    since: string;
  }>;
}

/** Site picker option (`GET /api/portal/assignments/site-options`). */
export interface SiteOption {
  id: string;
  name: string;
  address: string;
  client: { id: string; name: string };
}

export function parseAssignmentStatusFilter(raw: string | null | undefined): AssignmentStatusFilter {
  return (ASSIGNMENT_STATUS_FILTERS as readonly string[]).includes(raw ?? "")
    ? (raw as AssignmentStatusFilter)
    : "active";
}
