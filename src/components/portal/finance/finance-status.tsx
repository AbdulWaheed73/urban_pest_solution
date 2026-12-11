import { Badge } from "@/components/ui/badge";
import type { ScheduleStatus } from "@/lib/portal/finance";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/lib/portal/schemas/finance";
import type { BadgeStyle } from "@/components/portal";

export const SCHEDULE_STATUS_BADGE: Record<ScheduleStatus, BadgeStyle> = {
  scheduled: { label: "Scheduled", variant: "secondary" },
  partial: { label: "Partial", variant: "outline", className: "border-amber/40 bg-amber/10 text-amber" },
  paid: { label: "Paid", variant: "outline", className: "border-forest/30 bg-forest-light text-forest" },
  overdue: { label: "Overdue", variant: "destructive" },
};

export function ScheduleStatusBadge({ status }: { status: ScheduleStatus }) {
  const s = SCHEDULE_STATUS_BADGE[status];
  return (
    <Badge variant={s.variant} className={s.className}>
      {s.label}
    </Badge>
  );
}

export function PaymentMethodBadge({ method }: { method: PaymentMethod }) {
  return <Badge variant="secondary">{PAYMENT_METHOD_LABELS[method]}</Badge>;
}
