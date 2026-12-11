import { CheckIcon, FlagIcon, HandIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { confirmationChipLabel, type ClientConfirmation } from "@/lib/portal/client-visits";
import { cn } from "@/lib/utils";

/** "Please confirm" (accent) / "Confirmed" / "Disputed"; nothing for a visit still in progress. */
export function ConfirmationChip({ confirmation, isOpen }: { confirmation: ClientConfirmation; isOpen: boolean }) {
  const label = confirmationChipLabel(confirmation, isOpen);
  if (!label) return null;
  const Icon = confirmation === "confirmed" ? CheckIcon : confirmation === "disputed" ? FlagIcon : HandIcon;
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1",
        confirmation === "none" && "border-amber/40 bg-amber/15 font-semibold text-amber-dark",
        confirmation === "confirmed" && "border-forest/30 bg-forest-light text-forest",
        confirmation === "disputed" && "border-destructive/30 bg-destructive/10 text-destructive",
      )}
    >
      <Icon className="size-3" aria-hidden />
      {label}
    </Badge>
  );
}
