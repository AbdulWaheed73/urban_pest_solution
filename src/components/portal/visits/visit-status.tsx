import { CheckIcon, MinusIcon, TriangleAlertIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { reasonLabel } from "@/lib/portal/visit-labels";
import type { Verification } from "@/lib/portal/schema/visits";
import { cn } from "@/lib/utils";

export function VerificationBadge({ verification, className }: { verification: Verification; className?: string }) {
  if (verification === "verified") return <Badge className={className}>Verified</Badge>;
  if (verification === "rejected") return <Badge variant="destructive" className={className}>Rejected</Badge>;
  return (
    <Badge variant="secondary" className={className}>
      <TriangleAlertIcon data-icon="inline-start" />
      Flagged
    </Badge>
  );
}

export type ConfirmationKind = "none" | "confirmed" | "disputed";

/** Compact icon: check (client confirmed), alert (disputed), dash (no response). */
export function ConfirmationIcon({ state }: { state: ConfirmationKind }) {
  if (state === "confirmed") return <CheckIcon className="size-4 text-forest" aria-label="Client confirmed" />;
  if (state === "disputed") return <TriangleAlertIcon className="size-4 text-destructive" aria-label="Client disputed" />;
  return <MinusIcon className="size-4 text-muted-foreground" aria-label="No client response" />;
}

export function ConfirmationBadge({ state }: { state: ConfirmationKind }) {
  if (state === "confirmed") return <Badge variant="secondary" className="bg-forest/10 text-forest">Client confirmed</Badge>;
  if (state === "disputed") return <Badge variant="destructive">Client disputed</Badge>;
  return <Badge variant="outline">No client response</Badge>;
}

const STATUS_LABEL = { open: "In progress", closed: "Completed", auto_closed: "Auto-closed" } as const;

export function VisitStatusBadge({ status }: { status: keyof typeof STATUS_LABEL }) {
  return <Badge variant="outline">{STATUS_LABEL[status]}</Badge>;
}

export function ReasonChips({ reasons, max = 2, className }: { reasons: string[]; max?: number; className?: string }) {
  if (reasons.length === 0) return <span className="text-muted-foreground">—</span>;
  const shown = reasons.slice(0, max);
  const extra = reasons.length - shown.length;
  return (
    <span className={cn("flex flex-wrap items-center gap-1", className)}>
      {shown.map((r) => (
        <Badge key={r} variant="outline" className="max-w-40 truncate font-normal">
          {reasonLabel(r)}
        </Badge>
      ))}
      {extra > 0 && (
        <Badge variant="outline" className="font-normal" title={reasons.slice(max).map(reasonLabel).join(", ")}>
          +{extra}
        </Badge>
      )}
    </span>
  );
}
