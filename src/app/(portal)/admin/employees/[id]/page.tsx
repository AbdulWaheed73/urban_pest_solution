import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PhoneIcon } from "lucide-react";
import { DetailSkeleton, SectionCard } from "@/components/portal";
import { AttendancePanel } from "@/components/portal/attendance/attendance-panel";
import { AssignmentsPanel } from "@/components/portal/assignments/assignments-panel";
import { AccountPanel } from "@/components/portal/employees/account-panel";
import { EmployeeHeaderActions } from "@/components/portal/employees/employee-header-actions";
import { EmployeeStatusBadge } from "@/components/portal/employees/employee-status";
import { EmployeeTabs } from "@/components/portal/employees/employee-tabs";
import { PhotoUploader } from "@/components/portal/employees/photo-uploader";
import { PayrollHistoryPanel } from "@/components/portal/payroll/payroll-history-panel";
import { DocumentsPanel } from "@/components/portal/documents/documents-panel";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/portal/auth";
import { getEmployee } from "@/lib/portal/data/employees";
import { formatDate, formatDateTime, formatPKR } from "@/lib/portal/format";
import { idSchema } from "@/lib/portal/schemas/common";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!idSchema.safeParse(id).success) return null;
  return getEmployee(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const employee = await load(id);
  return { title: employee?.fullName ?? "Employee" };
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

const dash = <span className="text-muted-foreground">—</span>;

export default async function EmployeeDetailPage({ params }: Props) {
  const { id } = await params;
  await requireUser("admin", `/admin/employees/${id}`);
  const employee = await load(id);
  if (!employee) notFound();

  const profile = (
    <div className="grid gap-6 lg:grid-cols-2">
      <SectionCard title="Employment" description="Dates and salary feed payroll calculations.">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Designation">{employee.designation ?? dash}</Detail>
          <Detail label="Status">
            <EmployeeStatusBadge status={employee.status} />
          </Detail>
          <Detail label="Joined">{formatDate(employee.joinedOn)}</Detail>
          <Detail label="Ended">{employee.endedOn ? formatDate(employee.endedOn) : dash}</Detail>
          <Detail label="Base salary (monthly)">{formatPKR(employee.baseSalary)}</Detail>
        </dl>
      </SectionCard>
      <SectionCard title="Identity">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Phone">{employee.phone}</Detail>
          <Detail label="CNIC">{employee.cnic ?? dash}</Detail>
        </dl>
      </SectionCard>
      <SectionCard title="Record">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Created">{formatDateTime(employee.createdAt)}</Detail>
          <Detail label="Last updated">{formatDateTime(employee.updatedAt)}</Detail>
          <Detail label="Employee ID">
            <code className="text-xs">{employee.id}</code>
          </Detail>
        </dl>
      </SectionCard>
    </div>
  );

  return (
    <div className="space-y-6">
      <Card className="p-4 md:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <PhotoUploader employee={employee} />
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">{employee.fullName}</h1>
                  <EmployeeStatusBadge status={employee.status} />
                </div>
                {employee.designation && <p className="text-sm text-muted-foreground">{employee.designation}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <EmployeeHeaderActions employee={employee} />
              </div>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <Detail label="Phone">
                <a href={`tel:${employee.phone}`} className="inline-flex items-center gap-1.5 hover:underline">
                  <PhoneIcon className="size-3.5 text-muted-foreground" aria-hidden />
                  {employee.phone}
                </a>
              </Detail>
              <Detail label="CNIC">{employee.cnic ?? dash}</Detail>
              <Detail label="Joined">{formatDate(employee.joinedOn)}</Detail>
              <Detail label="Ended">{employee.endedOn ? formatDate(employee.endedOn) : dash}</Detail>
              <Detail label="Base salary">{formatPKR(employee.baseSalary)}</Detail>
            </dl>
          </div>
        </div>
      </Card>
      <Suspense fallback={<DetailSkeleton />}>
        {/* Later tickets pass their panels here: assignments (A5), attendance (B6), payroll (B7). */}
        <EmployeeTabs
          slots={{
            profile,
            documents: <DocumentsPanel ownerType="employee" ownerId={employee.id} />,
            assignments: <AssignmentsPanel context="employee" employeeId={employee.id} />,
            attendance: <AttendancePanel employeeId={employee.id} />,
            payroll: <PayrollHistoryPanel employeeId={employee.id} />,
            account: <AccountPanel employeeId={employee.id} initial={employee} />,
          }}
        />
      </Suspense>
    </div>
  );
}
