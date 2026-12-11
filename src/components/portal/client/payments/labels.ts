import type { ScheduleStatus } from "@/lib/portal/finance";
import type { BadgeStyle } from "@/components/portal";

/** Customer-friendly wording (internal "scheduled"/"partial" read oddly to a client). */
export const CLIENT_STATUS_BADGE: Record<ScheduleStatus, BadgeStyle> = {
  scheduled: { label: "Due", variant: "secondary" },
  partial: { label: "Part paid", variant: "outline", className: "border-amber/40 bg-amber/10 text-amber" },
  paid: { label: "Paid", variant: "outline", className: "border-forest/30 bg-forest-light text-forest" },
  overdue: { label: "Overdue", variant: "destructive" },
};

export function clientStatusLabel(status: ScheduleStatus): string {
  return CLIENT_STATUS_BADGE[status].label;
}
