import { Suspense } from "react";
import { requireUser } from "@/lib/portal/auth";
import { TableSkeleton } from "@/components/portal";
import { AttendanceMatrix } from "@/components/portal/attendance/attendance-matrix";

export const metadata = { title: "Attendance" };

export default async function AttendancePage() {
  await requireUser("admin", "/admin/attendance");
  return (
    <Suspense fallback={<TableSkeleton rows={8} cols={8} />}>
      <AttendanceMatrix />
    </Suspense>
  );
}
