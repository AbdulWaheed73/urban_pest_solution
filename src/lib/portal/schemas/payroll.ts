import { z } from "zod";
import type { DayView } from "./attendance";

export const PAYROLL_FILTERS = ["all", "draft", "finalized", "paid", "stale"] as const;
export type PayrollFilter = (typeof PAYROLL_FILTERS)[number];
export const payrollFilterSchema = z.enum(PAYROLL_FILTERS);

export const PAYROLL_SORT_KEYS = ["name", "netPay", "absentDays"] as const;
export type PayrollSortKey = (typeof PAYROLL_SORT_KEYS)[number];

export const PAYROLL_STATUS_VALUES = ["draft", "finalized", "paid"] as const;
export type PayrollStatus = (typeof PAYROLL_STATUS_VALUES)[number];

export const ADJUSTMENT_LIMIT = 10_000_000;

export const adjustmentSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(80),
  amount: z
    .number("Enter a whole number")
    .int("Enter a whole number")
    .min(-ADJUSTMENT_LIMIT, "Amount is too large")
    .max(ADJUSTMENT_LIMIT, "Amount is too large")
    .refine((n) => n !== 0, "Amount cannot be zero"),
});
export type AdjustmentInput = z.infer<typeof adjustmentSchema>;

export const markPaidSchema = z.object({
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type MarkPaidInput = z.infer<typeof markPaidSchema>;

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(12),
});

/** The numbers stored on a payroll period (everything the breakdown can explain). */
export interface PeriodView {
  id: string;
  employeeId: string;
  year: number;
  month: number;
  baseSalary: number;
  calendarDays: number;
  employedDays: number;
  workingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  dailyRate: number;
  deduction: number;
  adjustmentsTotal: number;
  netPay: number;
  status: PayrollStatus;
  stale: boolean;
  finalizedAt: number | null;
  paidAt: number | null;
  note: string | null;
  updatedAt: number;
}

export interface PayrollEmployee {
  id: string;
  fullName: string;
  designation: string | null;
  photoKey: string | null;
  updatedAt: number;
  status: "active" | "inactive";
  joinedOn: string;
  endedOn: string | null;
}

export interface PayrollRow extends PeriodView {
  employee: PayrollEmployee;
}

export interface PayrollTotals {
  employees: number;
  totalBase: number;
  totalDeductions: number;
  totalAdjustments: number;
  totalNet: number;
  draft: number;
  finalized: number;
  paid: number;
  stale: number;
}

export interface PayrollListResult {
  items: PayrollRow[];
  page: number;
  pageSize: number;
  total: number;
  totals: PayrollTotals;
  year: number;
  month: number;
}

export interface AdjustmentView {
  id: string;
  periodId: string;
  label: string;
  amount: number;
  createdAt: number;
}

export interface PayrollFormulas {
  net: string;
  deduction: string;
  dailyRate: string;
  note: string | null;
}

export interface PayrollDetail {
  period: PeriodView;
  employee: PayrollEmployee;
  days: DayView[];
  adjustments: AdjustmentView[];
  formulas: PayrollFormulas;
  /** True once the calendar month has fully passed (finalize allowed). */
  monthOver: boolean;
}

export interface PayrollHistoryResult {
  items: PeriodView[];
  page: number;
  pageSize: number;
  total: number;
}
