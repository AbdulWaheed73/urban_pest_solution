import { todayPk } from "./dates";
import { HttpError } from "./http";
import { monthQuerySchema } from "./schemas/attendance";

/** `?year&month` with the current PKT month as default; invalid values are a 400. */
export function parseMonth(request: Request): { year: number; month: number } {
  const sp = new URL(request.url).searchParams;
  const today = todayPk();
  const parsed = monthQuerySchema.safeParse({
    year: sp.get("year") ?? today.slice(0, 4),
    month: sp.get("month") ?? today.slice(5, 7),
  });
  if (!parsed.success) throw new HttpError(400, "validation_error", "Invalid year or month");
  return parsed.data;
}
