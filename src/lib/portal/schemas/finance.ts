import { z } from "zod";
import { todayPk } from "../dates";
import type { ClientBalance, ScheduleStatus } from "../finance";
import { isoDateSchema } from "./common";

export const PAYMENT_METHOD_VALUES = ["cash", "bank", "cheque", "online", "other"] as const;
export const paymentMethodSchema = z.enum(PAYMENT_METHOD_VALUES);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  bank: "Bank transfer",
  cheque: "Cheque",
  online: "Online",
  other: "Other",
};

/** Form inputs send "" for an empty optional field: store that as null. */
function optionalText(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();
}

const amountSchema = z
  .number({ error: "Enter an amount" })
  .int("Amount must be a whole number of rupees")
  .gt(0, "Amount must be greater than 0")
  .max(2_000_000_000, "Amount is too large");

export const scheduleSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120, "Title is too long"),
  amount: amountSchema,
  dueDate: isoDateSchema,
  notes: optionalText(1000, "Notes"),
});
export const scheduleUpdateSchema = scheduleSchema.partial();
export type ScheduleFormInput = z.input<typeof scheduleSchema>;
export type ScheduleFormValues = z.output<typeof scheduleSchema>;

export const paymentSchema = z.object({
  amount: amountSchema,
  paidOn: isoDateSchema.refine((d) => d <= todayPk(), "Payment date cannot be in the future"),
  method: paymentMethodSchema,
  scheduleId: z.string().uuid().nullable().optional(),
  reference: optionalText(80, "Reference"),
  note: optionalText(500, "Note"),
});
export const paymentUpdateSchema = paymentSchema.partial();
export type PaymentFormInput = z.input<typeof paymentSchema>;
export type PaymentFormValues = z.output<typeof paymentSchema>;

export const RECEIVABLES_SORT_KEYS = ["name", "outstanding", "overdueAmount", "nextDueDate"] as const;
export const RECEIVABLES_FILTERS = ["all", "overdue", "outstanding"] as const;
export type ReceivablesFilter = (typeof RECEIVABLES_FILTERS)[number];

export interface ScheduleItem {
  id: string;
  clientId: string;
  title: string;
  amount: number;
  dueDate: string;
  /** Computed live from linked payments and today (Asia/Karachi). */
  status: ScheduleStatus;
  paid: number;
  notes: string | null;
  createdAt: number;
}

export interface PaymentItem {
  id: string;
  clientId: string;
  scheduleId: string | null;
  scheduleTitle: string | null;
  amount: number;
  paidOn: string;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
  createdAt: number;
}

/** Shape of `GET /api/portal/clients/:id/finance`. */
export interface ClientFinance {
  balance: ClientBalance;
  schedules: ScheduleItem[];
  payments: PaymentItem[];
}

/** Row of `GET /api/portal/finance/receivables`. */
export interface ReceivableRow {
  clientId: string;
  name: string;
  city: string;
  totalDue: number;
  totalPaid: number;
  outstanding: number;
  overdueAmount: number;
  overdueCount: number;
  nextDueDate: string | null;
}

/** Shape of `GET /api/portal/finance/summary`. */
export interface ReceivablesSummary {
  totalOutstanding: number;
  overdueAmount: number;
  clientsOverdue: number;
}
