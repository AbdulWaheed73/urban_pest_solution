"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeftIcon, PrinterIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { useRegenerateSiteQr } from "@/hooks/portal/use-sites";

/** Buttons around the printable sticker. Hidden in print by the page's scoped stylesheet. */
export function StickerActions({ siteId, clientId }: { siteId: string; clientId: string }) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const regenerate = useRegenerateSiteQr(clientId);
  return (
    <div className="sticker-actions flex flex-wrap gap-2">
      <Button variant="outline" render={<Link href={`/admin/clients/${clientId}?tab=sites`} />}>
        <ArrowLeftIcon data-icon="inline-start" />
        Back to client
      </Button>
      <Button onClick={() => window.print()}>
        <PrinterIcon data-icon="inline-start" />
        Print
      </Button>
      <Button variant="outline" onClick={() => setConfirmOpen(true)}>
        <RefreshCwIcon data-icon="inline-start" />
        Regenerate sticker
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Regenerate sticker?"
        description="Old stickers stop working immediately."
        confirmLabel="Regenerate"
        destructive
        onConfirm={async () => {
          await regenerate.mutateAsync(siteId);
        }}
      />
    </div>
  );
}
