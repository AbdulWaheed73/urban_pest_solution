import { compareIsoDates, daysInMonth, eachDateInMonth, isSunday } from "./dates";

const PKR = new Intl.NumberFormat("en-PK", {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatPKR(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}PKR ${PKR.format(Math.abs(rounded))}`;
}

export type DayStatus = "present" | "absent" | "leave" | "off" | "holiday";

export interface PayrollInput {
  baseSalary: number;
  year: number;
  month: number;
  joinedOn: string;
  endedOn?: string | null;
  days: Array<{ date: string; status: DayStatus }>;
  adjustments: Array<{ amount: number }>;
}

export interface PayrollResult {
  calendarDays: number;
  employedDays: number;
  workingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  dailyRate: number;
  deduction: number;
  netPay: number;
  adjustmentsTotal: number;
}

export function computePayroll(input: PayrollInput): PayrollResult {
  const { baseSalary, year, month, joinedOn, endedOn, days, adjustments } = input;
  const calendarDays = daysInMonth(year, month);
  const inRange = (date: string) =>
    compareIsoDates(date, joinedOn) >= 0 && (!endedOn || compareIsoDates(date, endedOn) <= 0);

  const holidayDates = new Set(days.filter((d) => d.status === "holiday").map((d) => d.date));
  const employed = eachDateInMonth(year, month).filter(inRange);
  const employedDays = employed.length;
  const workingDays = employed.filter((d) => !isSunday(d) && !holidayDates.has(d)).length;

  // One status per date (last wins), only within the employed range.
  const byDate = new Map<string, DayStatus>();
  for (const d of days) if (inRange(d.date)) byDate.set(d.date, d.status);

  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  for (const [date, status] of byDate) {
    if (status === "present") presentDays++;
    else if (status === "leave") leaveDays++;
    else if (status === "absent" && !isSunday(date)) absentDays++; // Sunday is never an absence
  }
  absentDays = Math.min(absentDays, employedDays);

  const adjustmentsTotal = adjustments.reduce((s, a) => s + a.amount, 0);
  const dailyRate = Math.round(baseSalary / calendarDays);
  const deduction = Math.min(baseSalary, Math.round((baseSalary * absentDays) / calendarDays));
  const netPay = Math.max(
    0,
    Math.round((baseSalary * (employedDays - absentDays)) / calendarDays) + adjustmentsTotal,
  );

  return {
    calendarDays,
    employedDays,
    workingDays,
    presentDays,
    absentDays,
    leaveDays,
    dailyRate,
    deduction,
    netPay,
    adjustmentsTotal,
  };
}
