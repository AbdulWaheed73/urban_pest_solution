/**
 * Re-derives the attendance day for one employee after a verdict change (photo processor, visit
 * review). The implementation lives in the attendance data module; this file keeps the import path
 * stable for those callers.
 */
export { reDeriveAttendanceForDay } from "./data/attendance";
