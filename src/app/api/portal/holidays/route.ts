import { requireApiUser } from "@/lib/portal/api-auth";
import { listHolidays, upsertHoliday } from "@/lib/portal/data/attendance";
import { getDb } from "@/lib/portal/db";
import { todayPk } from "@/lib/portal/dates";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";
import { holidaySchema, yearQuerySchema } from "@/lib/portal/schemas/attendance";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const raw = new URL(request.url).searchParams.get("year") ?? todayPk().slice(0, 4);
  const parsed = yearQuerySchema.safeParse({ year: raw });
  if (!parsed.success) throw new HttpError(400, "validation_error", "Invalid year");
  return jsonOk({ year: parsed.data.year, items: await listHolidays(getDb(), parsed.data.year) });
});

export const POST = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "admin");
  const parsed = await parseJson(request, holidaySchema);
  if ("response" in parsed) return parsed.response;
  return jsonOk(await upsertHoliday(getDb(), parsed.data, user));
});
