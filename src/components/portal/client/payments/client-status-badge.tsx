import { Badge } from "@/components/ui/badge";
import type { ScheduleStatus } from "@/lib/portal/finance";
import { CLIENT_STATUS_BADGE } from "./labels";

export function ClientStatusBadge({ status }: { status: ScheduleStatus }) {
  const s = CLIENT_STATUS_BADGE[status];
  return (
    <Badge variant={s.variant} className={s.className}>
      {s.label}
    </Badge>
  );
}
