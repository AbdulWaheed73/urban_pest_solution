import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/portal";
import { StickerActions } from "@/components/portal/clients/sites/sticker-actions";
import { requireUser } from "@/lib/portal/auth";
import { getSiteWithClient } from "@/lib/portal/data/sites";
import { idSchema } from "@/lib/portal/schemas/common";

type Props = { params: Promise<{ siteId: string }> };

export const metadata: Metadata = { title: "QR sticker" };

// A5 sticker. The admin layout wraps this page, so print hides its chrome via sidebar data-slots.
const PRINT_CSS = `
@page { size: A5; margin: 10mm; }
@media print {
  [data-slot="sidebar-wrapper"] > [data-slot="sidebar"],
  [data-slot="sidebar-wrapper"] [data-slot="sidebar-gap"],
  [data-slot="sidebar-wrapper"] [data-slot="sidebar-container"],
  [data-slot="sidebar-inset"] > header,
  .sticker-hide-print { display: none !important; }
  [data-slot="sidebar-inset"], main { margin: 0 !important; padding: 0 !important; background: none !important; }
  .sticker-sheet { box-shadow: none !important; border: 2px solid #000 !important; margin: 0 !important; }
}
`;

export default async function SiteQrPage({ params }: Props) {
  const { siteId } = await params;
  await requireUser("admin", `/admin/sites/${siteId}/qr`);
  if (!idSchema.safeParse(siteId).success) notFound();
  const site = await getSiteWithClient(siteId);
  if (!site) notFound();

  return (
    <div className="space-y-6">
      <style>{PRINT_CSS}</style>
      <div className="sticker-hide-print space-y-4">
        <PageHeader title="QR sticker" description={`${site.clientName} · ${site.name}`} />
        <StickerActions siteId={site.id} clientId={site.clientId} />
        {!site.isActive && (
          <p className="text-sm text-muted-foreground">This site is inactive. Activate it before handing out stickers.</p>
        )}
      </div>
      <div
        className="sticker-sheet mx-auto flex w-full max-w-[128mm] flex-col items-center gap-4 rounded-xl border bg-white p-[8mm] text-center text-black shadow-sm"
        style={{ minHeight: "180mm" }}
      >
        <p className="text-sm font-medium tracking-wide uppercase">{site.clientName}</p>
        <h2 className="font-heading text-3xl leading-tight font-semibold">{site.name}</h2>
        <p className="text-sm">{site.address}</p>
        {/* Plain img: SVG from an auth-protected route; version param busts the no-store cache after regenerate. */}
        <img
          src={`/api/portal/sites/${site.id}/qr.svg?v=${site.qrVersion}`}
          alt={`QR code for ${site.name}`}
          style={{ width: "60mm", height: "60mm" }}
          className="my-2"
        />
        <p className="text-base font-medium">Scan with the UPS Field app to check in</p>
        <p className="text-[10px] text-neutral-500">Sticker version {site.qrVersion}</p>
        <p className="mt-auto font-heading text-lg font-bold tracking-tight">Urban Pest Solution</p>
      </div>
    </div>
  );
}
