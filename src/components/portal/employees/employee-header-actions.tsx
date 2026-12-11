"use client";

import * as React from "react";
import { PencilIcon, PowerIcon, PowerOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmployeeFormDialog } from "@/components/portal/employees/employee-form-dialog";
import { EmployeeStatusDialog } from "@/components/portal/employees/employee-status";
import type { EmployeeDetail } from "@/lib/portal/schemas/employees";

export function EmployeeHeaderActions({ employee }: { employee: EmployeeDetail }) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [statusTarget, setStatusTarget] = React.useState<EmployeeDetail | null>(null);
  const active = employee.status === "active";
  return (
    <>
      <Button variant="outline" onClick={() => setEditOpen(true)}>
        <PencilIcon data-icon="inline-start" />
        Edit
      </Button>
      <Button variant={active ? "outline" : "default"} onClick={() => setStatusTarget(employee)}>
        {active ? <PowerOffIcon data-icon="inline-start" /> : <PowerIcon data-icon="inline-start" />}
        {active ? "Deactivate" : "Activate"}
      </Button>
      <EmployeeFormDialog open={editOpen} onOpenChange={setEditOpen} employee={employee} />
      <EmployeeStatusDialog employee={statusTarget} onClose={() => setStatusTarget(null)} />
    </>
  );
}
