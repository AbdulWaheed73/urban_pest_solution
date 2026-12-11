import { Badge } from "@/components/ui/badge";
import type { PayrollStatus } from "@/lib/portal/schemas/payroll";

const STATUS: Record<PayrollStatus, { label: string; variant: "secondary" | "outline"; className?: string }> = {
  draft: { label: "Draft", variant: "secondary" },
  finalized: { label: "Finalized", variant: "outline", className: "border-amber/40 bg-amber/10 text-amber" },
  paid: { label: "Paid", variant: "outline", className: "border-forest/30 bg-forest-light text-forest" },
};

export function PayrollStatusBadge({ status, stale }: { status: PayrollStatus; stale?: boolean }) {
  const s = STATUS[status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge variant={s.variant} className={s.className}>
        {s.label}
      </Badge>
      {stale && <Badge variant="destructive">Stale</Badge>}
    </span>
  );
}
