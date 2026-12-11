import { requireUser } from "@/lib/portal/auth";
import { HolidaysManager } from "@/components/portal/attendance/holidays-manager";

export const metadata = { title: "Public holidays" };

export default async function HolidaysPage() {
  await requireUser("admin", "/admin/settings/holidays");
  return <HolidaysManager />;
}
