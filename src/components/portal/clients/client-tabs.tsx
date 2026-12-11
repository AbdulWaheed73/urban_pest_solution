"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { ClockIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/portal/empty-state";

export const CLIENT_TABS = [
  { key: "profile", label: "Profile", blurb: "" },
  { key: "contacts", label: "Contacts", blurb: "Contacts and portal logins will appear here." },
  { key: "sites", label: "Sites", blurb: "Sites and QR stickers will appear here." },
  { key: "documents", label: "Documents", blurb: "Contracts and documents will appear here." },
  { key: "finance", label: "Finance", blurb: "Payment schedules and balances will appear here." },
  { key: "assignments", label: "Assignments", blurb: "Staff assigned to this client's sites will appear here." },
] as const;

export type ClientTabKey = (typeof CLIENT_TABS)[number]["key"];

const isTabKey = (v: string | null): v is ClientTabKey => CLIENT_TABS.some((t) => t.key === v);

/**
 * URL-driven (`?tab=`) tab shell for the client detail page. Later tickets pass their panel via
 * `slots`; any tab without a slot shows a "Coming soon" placeholder.
 */
export function ClientTabs({ slots }: { slots: Partial<Record<ClientTabKey, React.ReactNode>> }) {
  const searchParams = useSearchParams();
  const raw = searchParams.get("tab");
  const active: ClientTabKey = isTabKey(raw) ? raw : "profile";

  function onChange(value: unknown) {
    if (typeof value !== "string" || !isTabKey(value)) return;
    const url = new URL(window.location.href);
    if (value === "profile") url.searchParams.delete("tab");
    else url.searchParams.set("tab", value);
    // Next integrates with the History API: updates useSearchParams without a server round trip.
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }

  return (
    <Tabs value={active} onValueChange={onChange} className="gap-4">
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <TabsList variant="line" className="h-10 min-w-max border-b">
          {CLIENT_TABS.map((t) => (
            <TabsTrigger key={t.key} value={t.key} className="h-9 px-3">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {CLIENT_TABS.map((t) => (
        <TabsContent key={t.key} value={t.key}>
          {slots[t.key] ?? (
            <EmptyState icon={<ClockIcon />} title="Coming soon" description={t.blurb} />
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}
