"use client";

import { AlertCircleIcon, CheckIcon, ClockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { friendlyReason } from "@/lib/portal/checkin-client";
import { formatClock } from "@/lib/portal/me-helpers";
import { cn } from "@/lib/utils";
import { useCheckinStore, type CheckVerdict } from "@/stores/checkin-store";
import { requestChallenge } from "./checkin-actions";

const TONE: Record<CheckVerdict, { ring: string; icon: typeof CheckIcon }> = {
  verified: { ring: "bg-amber text-white", icon: CheckIcon },
  flagged: { ring: "bg-forest-light text-forest", icon: ClockIcon },
  rejected: { ring: "bg-destructive/10 text-destructive", icon: AlertCircleIcon },
};

export function ResultStep({ onDone }: { onDone: () => void }) {
  const result = useCheckinStore((s) => s.result);
  if (!result) return null;
  const { verdict, reasons, siteName, serverTime, type } = result;
  const Icon = TONE[verdict].icon;
  const verb = type === "in" ? "Checked in" : "Checked out";
  const when = `${verb} at ${formatClock(serverTime)}${siteName ? ` · ${siteName}` : ""}`;

  const tryAgain = async () => {
    const st = useCheckinStore.getState();
    st.clearPhoto();
    st.clearResult();
    st.setNotice(null);
    await requestChallenge(true);
    useCheckinStore.getState().setStep("camera");
  };

  return (
    <div className="flex flex-1 flex-col px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <span
          className={cn(
            "flex size-28 items-center justify-center rounded-full animate-in zoom-in-50 fade-in duration-500",
            TONE[verdict].ring,
          )}
        >
          <Icon className="size-14 animate-in zoom-in-75 duration-700 delay-150 fill-mode-both" strokeWidth={verdict === "verified" ? 3 : 2} aria-hidden />
        </span>

        {verdict === "verified" ? (
          <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-500 delay-200 fill-mode-both">
            <h1 className="text-3xl font-semibold tracking-tight">{type === "in" ? "You're checked in" : "You're checked out"}</h1>
            <p className="text-base text-muted-foreground">{when}</p>
            <p className="inline-flex h-7 items-center gap-1.5 rounded-full bg-amber/10 px-3 text-sm font-medium text-amber">
              <CheckIcon className="size-4" aria-hidden /> Verified
            </p>
          </div>
        ) : null}

        {verdict === "flagged" ? (
          <div className="w-full max-w-sm space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-500 delay-200 fill-mode-both">
            <h1 className="text-3xl font-semibold tracking-tight">Recorded · under review</h1>
            <p className="text-base text-muted-foreground">{when}</p>
            {reasons.length > 0 ? (
              <ul className="space-y-1.5 rounded-2xl bg-card p-4 text-left text-sm ring-1 ring-foreground/10">
                {reasons.map((r) => (
                  <li key={r} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-forest" aria-hidden />
                    {friendlyReason(r)}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-sm text-muted-foreground">
              This is normal in some buildings. Your supervisor can confirm it.
            </p>
          </div>
        ) : null}

        {verdict === "rejected" ? (
          <div className="w-full max-w-sm space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-500 delay-200 fill-mode-both">
            <h1 className="text-3xl font-semibold tracking-tight">Not accepted</h1>
            {reasons.length > 0 ? (
              <ul className="space-y-1.5 rounded-2xl bg-destructive/5 p-4 text-left text-sm ring-1 ring-destructive/20">
                {reasons.map((r) => (
                  <li key={r} className="flex items-start gap-2 font-medium text-destructive">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-destructive" aria-hidden />
                    {friendlyReason(r)}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-sm text-muted-foreground">Scan the sticker at this site and try again.</p>
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        {verdict === "rejected" ? (
          <Button size="lg" className="h-14 w-full rounded-xl text-base" onClick={() => void tryAgain()}>
            Try again
          </Button>
        ) : null}
        <Button
          size="lg"
          variant={verdict === "rejected" ? "outline" : "default"}
          className="h-14 w-full rounded-xl text-base"
          onClick={onDone}
        >
          Done
        </Button>
      </div>
    </div>
  );
}
