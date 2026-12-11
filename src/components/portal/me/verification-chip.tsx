import { AlertCircleIcon, CheckCircle2Icon, ClockIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type MeVerification = "verified" | "flagged" | "rejected";

const CHIP: Record<MeVerification, { label: string; className: string; icon: typeof ClockIcon }> = {
  verified: { label: "Verified", className: "bg-amber/10 text-amber", icon: CheckCircle2Icon },
  flagged: { label: "Under review", className: "bg-forest-light text-forest", icon: ClockIcon },
  rejected: { label: "Rejected · Ask admin", className: "bg-destructive/10 text-destructive", icon: AlertCircleIcon },
};

export function VerificationChip({ value, className }: { value: MeVerification; className?: string }) {
  const c = CHIP[value];
  const Icon = c.icon;
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium", c.className, className)}>
      <Icon className="size-3.5" aria-hidden />
      {c.label}
    </span>
  );
}
