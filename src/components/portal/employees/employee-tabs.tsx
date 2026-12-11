"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { ClockIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/portal/empty-state";

export const EMPLOYEE_TABS = [
  { key: "profile", label: "Profile", blurb: "" },
  { key: "documents", label: "Documents", blurb: "ID copies and contracts will appear here." },
  { key: "assignments", label: "Assignments", blurb: "Sites this employee is assigned to will appear here." },
  { key: "attendance", label: "Attendance", blurb: "The monthly attendance grid will appear here." },
  { key: "payroll", label: "Payroll", blurb: "Monthly payroll history will appear here." },
  { key: "account", label: "Account", blurb: "Login and device binding will appear here." },
] as const;

export type EmployeeTabKey = (typeof EMPLOYEE_TABS)[number]["key"];

const isTabKey = (v: string | null): v is EmployeeTabKey => EMPLOYEE_TABS.some((t) => t.key === v);

/**
 * URL-driven (`?tab=`) tab shell for the employee detail page. Later tickets (A5 assignments,
 * B6 attendance, B7 payroll) pass their panel via `slots`; any tab without a slot shows "Coming soon".
 */
export function EmployeeTabs({ slots }: { slots: Partial<Record<EmployeeTabKey, React.ReactNode>> }) {
  const searchParams = useSearchParams();
  const raw = searchParams.get("tab");
  const active: EmployeeTabKey = isTabKey(raw) ? raw : "profile";

  function onChange(value: unknown) {
    if (typeof value !== "string" || !isTabKey(value)) return;
    const url = new URL(window.location.href);
    if (value === "profile") url.searchParams.delete("tab");
    else url.searchParams.set("tab", value);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }

  return (
    <Tabs value={active} onValueChange={onChange} className="gap-4">
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <TabsList variant="line" className="h-10 min-w-max border-b">
          {EMPLOYEE_TABS.map((t) => (
            <TabsTrigger key={t.key} value={t.key} className="h-9 px-3">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {EMPLOYEE_TABS.map((t) => (
        <TabsContent key={t.key} value={t.key}>
          {slots[t.key] ?? <EmptyState icon={<ClockIcon />} title="Coming soon" description={t.blurb} />}
        </TabsContent>
      ))}
    </Tabs>
  );
}
