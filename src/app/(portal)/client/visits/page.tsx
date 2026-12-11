import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/portal";
import { VisitsView } from "@/components/portal/client/visits/visits-view";
import { requireUser } from "@/lib/portal/auth";
import { listClientSiteOptions } from "@/lib/portal/data/client-visits";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";
import VisitsLoading from "./loading";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Visits" };

export default async function ClientVisitsPage() {
  const user = await requireUser("client");
  const sites = user.clientId ? await listClientSiteOptions(getDb(), user.clientId) : [];
  return (
    <div className="space-y-6">
      <PageHeader title="Visits" description="Every technician visit to your sites, with photo proof." />
      <Suspense fallback={<VisitsLoading />}>
        <VisitsView today={todayPk()} sites={sites} />
      </Suspense>
    </div>
  );
}
