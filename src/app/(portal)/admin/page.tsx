import { AdminDashboard } from "@/components/portal/dashboard/admin-dashboard";
import { requireUser } from "@/lib/portal/auth";
import { getAdminDashboard } from "@/lib/portal/data/dashboard";
import { getDb } from "@/lib/portal/db";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireUser("admin", "/admin");
  const data = await getAdminDashboard(getDb());
  return <AdminDashboard initialData={data} email={user.email} />;
}
