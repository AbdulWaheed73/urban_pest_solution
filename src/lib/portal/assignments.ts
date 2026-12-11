/** Pure assignment date logic. Dates are Asia/Karachi ISO `YYYY-MM-DD`; lexicographic compare is correct. */

export const ASSIGNMENT_STATUSES = ["upcoming", "active", "ended", "inactive"] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export interface AssignmentDates {
  startDate: string;
  endDate: string | null;
  isActive: boolean;
}

/** SPEC 5.2: isActive, startDate <= date, endDate null or >= date. (Site/employee state is checked by callers.) */
export function isAssignmentActiveOn(a: AssignmentDates, isoDate: string): boolean {
  return a.isActive && a.startDate <= isoDate && (a.endDate === null || a.endDate >= isoDate);
}

/** Inclusive date ranges; a null end is open-ended (infinity). */
export function rangesOverlap(
  aStart: string,
  aEnd: string | null,
  bStart: string,
  bEnd: string | null,
): boolean {
  const aEndsBeforeBStarts = aEnd !== null && aEnd < bStart;
  const bEndsBeforeAStarts = bEnd !== null && bEnd < aStart;
  return !aEndsBeforeBStarts && !bEndsBeforeAStarts;
}

/** Disabled wins; otherwise derived from the dates relative to `today`. */
export function assignmentStatus(a: AssignmentDates, today: string): AssignmentStatus {
  if (!a.isActive) return "inactive";
  if (a.endDate !== null && a.endDate < today) return "ended";
  if (a.startDate > today) return "upcoming";
  return "active";
}
