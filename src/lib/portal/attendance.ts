import { compareIsoDates, isSunday } from "./dates";
import type { DayStatus } from "./money";

export interface DeriveInput {
  employee: { joinedOn: string; endedOn?: string | null };
  dates: string[];
  holidays: Set<string>;
  existing: Map<string, { status: DayStatus; source: "auto" | "manual" }>;
  visits: Map<string, { visitId: string; verification: "verified" | "flagged" | "rejected" }>;
}

export interface DerivedDay {
  date: string;
  status: DayStatus;
  source: "auto";
  visitId?: string;
}

export function deriveAttendance(input: DeriveInput): DerivedDay[] {
  const { employee, dates, holidays, existing, visits } = input;
  const out: DerivedDay[] = [];
  for (const date of dates) {
    if (compareIsoDates(date, employee.joinedOn) < 0) continue;
    if (employee.endedOn && compareIsoDates(date, employee.endedOn) > 0) continue;
    if (existing.get(date)?.source === "manual") continue;
    if (holidays.has(date)) {
      out.push({ date, status: "holiday", source: "auto" });
      continue;
    }
    if (isSunday(date)) {
      out.push({ date, status: "off", source: "auto" });
      continue;
    }
    const visit = visits.get(date);
    if (visit && (visit.verification === "verified" || visit.verification === "flagged")) {
      out.push({ date, status: "present", source: "auto", visitId: visit.visitId });
      continue;
    }
    out.push({ date, status: "absent", source: "auto" });
  }
  return out;
}
