import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { bool, createdAt, id, isoDate, pkr, timestampMs } from "./_helpers";
import { sites } from "./clients";

export const EMPLOYEE_STATUSES = ["active", "inactive"] as const;

export const employees = sqliteTable(
  "employees",
  {
    id: id(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    cnic: text("cnic"),
    designation: text("designation"),
    joinedOn: isoDate("joined_on").notNull(),
    endedOn: isoDate("ended_on"),
    baseSalary: pkr("base_salary").notNull(),
    photoKey: text("photo_key"),
    status: text("status", { enum: EMPLOYEE_STATUSES }).notNull().default("active"),
    deviceTokenHash: text("device_token_hash"),
    deviceLabel: text("device_label"),
    deviceBoundAt: timestampMs("device_bound_at"),
    createdAt: createdAt(),
    updatedAt: timestampMs("updated_at").notNull(),
  },
  (t) => [index("employees_status_name_idx").on(t.status, t.fullName)],
);

export const assignments = sqliteTable(
  "assignments",
  {
    id: id(),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    siteId: text("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "cascade" }),
    startDate: isoDate("start_date").notNull(),
    endDate: isoDate("end_date"),
    notes: text("notes"),
    isActive: bool("is_active").notNull().default(true),
    createdByUserId: text("created_by_user_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("assignments_employee_active_idx").on(t.employeeId, t.isActive),
    index("assignments_site_active_idx").on(t.siteId, t.isActive),
  ],
);

export const ATTENDANCE_STATUSES = ["present", "absent", "leave", "off", "holiday"] as const;
export const ATTENDANCE_SOURCES = ["auto", "manual"] as const;

export const attendanceDays = sqliteTable(
  "attendance_days",
  {
    id: id(),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    date: isoDate("date").notNull(),
    status: text("status", { enum: ATTENDANCE_STATUSES }).notNull(),
    source: text("source", { enum: ATTENDANCE_SOURCES }).notNull(),
    visitId: text("visit_id"),
    note: text("note"),
    markedByUserId: text("marked_by_user_id"),
    updatedAt: timestampMs("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("attendance_employee_date_unique").on(t.employeeId, t.date),
    index("attendance_date_idx").on(t.date),
  ],
);

export const holidays = sqliteTable("holidays", {
  date: isoDate("date").primaryKey(),
  name: text("name").notNull(),
});

export const PAYROLL_STATUSES = ["draft", "finalized", "paid"] as const;

export const payrollPeriods = sqliteTable(
  "payroll_periods",
  {
    id: id(),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    month: integer("month").notNull(),
    baseSalary: pkr("base_salary").notNull(),
    calendarDays: integer("calendar_days").notNull(),
    employedDays: integer("employed_days").notNull(),
    workingDays: integer("working_days").notNull(),
    presentDays: integer("present_days").notNull(),
    absentDays: integer("absent_days").notNull(),
    leaveDays: integer("leave_days").notNull(),
    dailyRate: pkr("daily_rate").notNull(),
    deduction: pkr("deduction").notNull(),
    adjustmentsTotal: pkr("adjustments_total").notNull().default(0),
    netPay: pkr("net_pay").notNull(),
    status: text("status", { enum: PAYROLL_STATUSES }).notNull().default("draft"),
    stale: bool("stale").notNull().default(false),
    finalizedAt: timestampMs("finalized_at"),
    paidAt: timestampMs("paid_at"),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: timestampMs("updated_at").notNull(),
  },
  (t) => [uniqueIndex("payroll_employee_month_unique").on(t.employeeId, t.year, t.month)],
);

export const payrollAdjustments = sqliteTable(
  "payroll_adjustments",
  {
    id: id(),
    periodId: text("period_id")
      .notNull()
      .references(() => payrollPeriods.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    amount: pkr("amount").notNull(),
    createdByUserId: text("created_by_user_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("payroll_adjustments_period_idx").on(t.periodId)],
);
