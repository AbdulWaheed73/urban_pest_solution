"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/portal/empty-state";
import { ClockIcon } from "lucide-react";

export const FINANCE_TABS = [
  { key: "receivables", label: "Receivables", blurb: "" },
  { key: "payroll", label: "Payroll", blurb: "Monthly payroll for employees will appear here." },
] as const;

export type FinanceTabKey = (typeof FINANCE_TABS)[number]["key"];

const isTabKey = (v: string | null): v is FinanceTabKey => FINANCE_TABS.some((t) => t.key === v);

/** URL-driven (`?tab=`) tab shell for `/admin/finance`. B7 passes the Payroll panel via `slots.payroll`. */
export function FinanceTabs({ slots }: { slots: Partial<Record<FinanceTabKey, React.ReactNode>> }) {
  const searchParams = useSearchParams();
  const raw = searchParams.get("tab");
  const active: FinanceTabKey = isTabKey(raw) ? raw : "receivables";

  function onChange(value: unknown) {
    if (typeof value !== "string" || !isTabKey(value)) return;
    // Each tab owns its own filters: drop them when switching.
    const url = new URL(window.location.href);
    url.search = "";
    if (value !== "receivables") url.searchParams.set("tab", value);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }

  return (
    <Tabs value={active} onValueChange={onChange} className="gap-4">
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <TabsList variant="line" className="h-10 min-w-max border-b">
          {FINANCE_TABS.map((t) => (
            <TabsTrigger key={t.key} value={t.key} className="h-9 px-3">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {FINANCE_TABS.map((t) => (
        <TabsContent key={t.key} value={t.key}>
          {slots[t.key] ?? <EmptyState icon={<ClockIcon />} title="Coming soon" description={t.blurb} />}
        </TabsContent>
      ))}
    </Tabs>
  );
}
