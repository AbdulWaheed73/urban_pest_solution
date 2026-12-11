import { z } from "zod";
import { emailSchema, phoneSchema } from "./common";

export const EMPLOYEE_STATUS_VALUES = ["active", "inactive"] as const;
export const employeeStatusSchema = z.enum(EMPLOYEE_STATUS_VALUES);
export type EmployeeStatus = z.infer<typeof employeeStatusSchema>;

export const EMPLOYEE_STATUS_FILTERS = ["all", "active", "inactive"] as const;
export type EmployeeStatusFilter = (typeof EMPLOYEE_STATUS_FILTERS)[number];

export const EMPLOYEE_LIST_SORT_KEYS = [
  "fullName",
  "designation",
  "joinedOn",
  "baseSalary",
  "status",
  "createdAt",
] as const;

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

const CNIC_PATTERN = /^\d{5}-?\d{7}-?\d$/;

/** "3520212345671" or "35202-1234567-1" -> "35202-1234567-1"; anything else -> null. */
export function normaliseCnic(input: string): string | null {
  const trimmed = input.trim();
  if (!CNIC_PATTERN.test(trimmed)) return null;
  const d = trimmed.replace(/\D/g, "");
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

/** Live formatter for a CNIC input: keeps digits (max 13) and inserts the dashes as the user types. */
export function formatCnicInput(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 13);
  if (d.length <= 5) return d;
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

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

/** Blank string or null -> null (clears the column on PATCH, and round-trips the form's own output); otherwise validated by `schema`. */
const optionalText = z.union([z.string(), z.null()]).transform((v) => (v ?? "").trim());

function blankToNull<S extends z.ZodType<string, string>>(schema: S) {
  return optionalText
    .pipe(z.union([z.literal(""), schema]))
    .transform((v) => (v === "" ? null : v))
    .optional();
}

const cnicField = optionalText
  .pipe(
    z.union([
      z.literal(""),
      z.string().refine((v) => normaliseCnic(v) !== null, "CNIC must be 13 digits (#####-#######-#)"),
    ]),
  )
  .transform((v) => (v === "" ? null : normaliseCnic(v)))
  .optional();

const shape = {
  fullName: z.string().trim().min(2, "Name must be at least 2 characters").max(120, "Name is too long"),
  phone: phoneSchema,
  cnic: cnicField,
  designation: blankToNull(z.string().max(80, "Designation is too long")),
  joinedOn: dateField,
  endedOn: optionalText
    .pipe(z.union([z.literal(""), dateField]))
    .transform((v) => (v === "" ? null : v))
    .optional(),
  baseSalary: z
    .number({ error: "Enter the monthly salary" })
    .int("Salary must be a whole number of rupees")
    .positive("Salary must be greater than 0"),
};

function checkDates(v: { joinedOn?: string; endedOn?: string | null }, ctx: z.RefinementCtx) {
  if (v.joinedOn && v.endedOn && v.endedOn < v.joinedOn) {
    ctx.addIssue({ code: "custom", path: ["endedOn"], message: "End date cannot be before the joined date" });
  }
}

export const employeeSchema = z.object(shape).superRefine(checkDates);
export const employeeUpdateSchema = z.object(shape).partial().superRefine(checkDates);

export const employeeStatusBodySchema = z.object({ status: employeeStatusSchema });
export const employeeLoginSchema = z.object({ email: emailSchema });
export const employeeLoginToggleSchema = z.object({ active: z.boolean() });

export type EmployeeFormInput = z.input<typeof employeeSchema>;
export type EmployeeFormValues = z.output<typeof employeeSchema>;

/** Row shape of `GET /api/portal/employees`. */
export interface EmployeeListItem {
  id: string;
  fullName: string;
  phone: string;
  cnic: string | null;
  designation: string | null;
  joinedOn: string;
  endedOn: string | null;
  baseSalary: number;
  status: EmployeeStatus;
  photoKey: string | null;
  hasLogin: boolean;
  loginActive: boolean | null;
  deviceBound: boolean;
  updatedAt: number;
  createdAt: number;
}

/** Shape of `GET /api/portal/employees/:id` (never exposes the device token hash). */
export interface EmployeeDetail extends EmployeeListItem {
  loginEmail: string | null;
  deviceLabel: string | null;
  deviceBoundAt: number | null;
}

/** URL of the photo stream; `v` busts the private 1h cache after a replace. */
export function employeePhotoUrl(e: { id: string; photoKey: string | null; updatedAt: number }): string | undefined {
  return e.photoKey ? `/api/portal/files/employee-photo/${e.id}?v=${e.updatedAt}` : undefined;
}
