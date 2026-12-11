import { CheckCircle2Icon, ClockIcon, XCircleIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { clientVerificationLabel } from "@/lib/portal/client-portal";
import { cn } from "@/lib/utils";

export function VerificationBadge({ verification }: { verification: string }) {
  const label = clientVerificationLabel(verification);
  const Icon = label === "Verified" ? CheckCircle2Icon : label === "Not accepted" ? XCircleIcon : ClockIcon;
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1",
        label === "Verified" && "border-amber/30 bg-amber/10 text-amber-dark",
        label === "Under review" && "bg-muted text-muted-foreground",
        label === "Not accepted" && "border-destructive/30 bg-destructive/10 text-destructive",
      )}
    >
      <Icon className="size-3" />
      {label}
    </Badge>
  );
}
