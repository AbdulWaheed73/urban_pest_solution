import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/portal";
import { PhotosView } from "@/components/portal/client/visits/photos-view";
import { requireUser } from "@/lib/portal/auth";
import { listClientSiteOptions } from "@/lib/portal/data/client-visits";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";
import PhotosLoading from "./loading";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Photos" };

export default async function ClientPhotosPage() {
  const user = await requireUser("client");
  const sites = user.clientId ? await listClientSiteOptions(getDb(), user.clientId) : [];
  return (
    <div className="space-y-6">
      <PageHeader title="Photos" description="Photo proof from every visit." />
      <Suspense fallback={<PhotosLoading />}>
        <PhotosView today={todayPk()} sites={sites} />
      </Suspense>
    </div>
  );
}
