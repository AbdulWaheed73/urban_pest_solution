import { z } from "zod";
import { isoDateSchema } from "./common";

export const DAY_STATUS_VALUES = ["present", "absent", "leave", "holiday", "off"] as const;
export const dayStatusSchema = z.enum(DAY_STATUS_VALUES);

export const monthQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
});

export const setDaySchema = z.object({
  status: dayStatusSchema,
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type SetDayInput = z.infer<typeof setDaySchema>;

export function isRealIsoDate(v: string): boolean {
  if (!isoDateSchema.safeParse(v).success) return false;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const realDateSchema = isoDateSchema.refine(isRealIsoDate, "Not a real calendar date");

export const holidaySchema = z.object({
  date: realDateSchema,
  name: z.string().trim().min(1, "Name is required").max(120),
});
export type HolidayInput = z.infer<typeof holidaySchema>;

export const yearQuerySchema = z.object({ year: z.coerce.number().int().min(2000).max(2100) });

export const matrixStatusSchema = z.enum(["active", "inactive", "all"]);
export type MatrixStatus = z.infer<typeof matrixStatusSchema>;

export interface DayView {
  date: string;
  weekday: number;
  status: (typeof DAY_STATUS_VALUES)[number] | null;
  source: "auto" | "manual" | null;
  visitId: string | null;
  note: string | null;
  inEmployment: boolean;
  future: boolean;
  holiday: string | null;
}

export interface MonthGrid {
  employeeId: string;
  year: number;
  month: number;
  today: string;
  joinedOn: string;
  endedOn: string | null;
  days: DayView[];
  totals: {
    present: number;
    absent: number;
    leave: number;
    off: number;
    holiday: number;
    unmarked: number;
  };
}

export interface MatrixCell {
  code: "P" | "A" | "L" | "O" | "H" | "-";
  manual: boolean;
  note: string | null;
  /** Employed that day and not in the future, so an override is allowed. */
  editable: boolean;
}

export interface MatrixRow {
  employee: {
    id: string;
    fullName: string;
    designation: string | null;
    photoKey: string | null;
    updatedAt: number;
    status: "active" | "inactive";
  };
  cells: MatrixCell[];
  totals: MonthGrid["totals"];
}

export interface MatrixResult {
  year: number;
  month: number;
  today: string;
  days: Array<{ date: string; weekday: number; holiday: string | null }>;
  items: MatrixRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface HolidayRow {
  date: string;
  name: string;
}
