import { eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/portal/api-auth";
import { currentDeviceHash } from "@/lib/portal/check-guard";
import { getDb, schema } from "@/lib/portal/db";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

/** Employee self status: device binding state (SPEC 5.1) and basic profile. */
export const GET = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "employee");
  if (!user.employeeId) throw new HttpError(403, "forbidden", "This account is not linked to an employee");
  const emp = await getDb()
    .select({
      fullName: schema.employees.fullName,
      designation: schema.employees.designation,
      photoKey: schema.employees.photoKey,
      deviceTokenHash: schema.employees.deviceTokenHash,
    })
    .from(schema.employees)
    .where(eq(schema.employees.id, user.employeeId))
    .get();
  if (!emp) throw new HttpError(404, "not_found", "Employee not found");
  const deviceBound = Boolean(emp.deviceTokenHash);
  const presented = await currentDeviceHash();
  return jsonOk({
    deviceBound,
    deviceMatches: deviceBound && presented === emp.deviceTokenHash,
    employee: { fullName: emp.fullName, designation: emp.designation, photoKey: emp.photoKey },
    email: user.email,
  });
});
