import type { AssignmentError } from "./data/assignments";
import { HttpError } from "./http";

const MAP: Record<AssignmentError, [number, string]> = {
  not_found: [404, "Assignment not found"],
  employee_not_found: [404, "Employee not found"],
  site_not_found: [404, "Site not found"],
  employee_inactive: [409, "This employee is inactive and cannot be assigned"],
  site_inactive: [409, "This site is inactive and cannot be assigned"],
  overlapping_assignment: [409, "This employee already has an overlapping assignment at this site"],
  invalid_dates: [400, "End date cannot be before the start date"],
  has_visits: [409, "This assignment has visits and cannot be deleted. End or disable it instead"],
};

export function assignmentHttpError(error: AssignmentError): HttpError {
  const [status, message] = MAP[error];
  return new HttpError(
    status,
    error === "invalid_dates" ? "validation_error" : error,
    message,
    error === "invalid_dates" ? { endDate: [message] } : undefined,
  );
}
