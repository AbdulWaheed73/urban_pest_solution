"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircleIcon, XIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCheckinStore, type CheckStep, type CheckType } from "@/stores/checkin-store";
import { requestChallenge } from "./checkin-actions";
import { CameraStep } from "./camera-step";
import { applyDevPreview, type DevPreview } from "./dev-preview";
import { IntroStep, readIntroSeen } from "./intro-step";
import { LocatingStep } from "./locating-step";
import { motionNeedsGesture, resetMotion, startMotion, stopMotion } from "./motion-collector";
import { ResultStep } from "./result-step";
import { ReviewStep } from "./review-step";
import { SubmittingStep } from "./submitting-step";

const STEP_LABEL: Record<CheckStep, string> = {
  intro: "Before you start",
  locating: "Step 1 of 3: confirming your location",
  camera: "Step 2 of 3: take a photo of the site sticker",
  review: "Step 3 of 3: review and confirm",
  submitting: "Uploading your photo",
  result: "Check complete",
};

const DOT: Record<CheckStep, number> = { intro: 0, locating: 0, camera: 1, review: 2, submitting: 2, result: 2 };
const REFRESH_LEAD_MS = 5000;

export function CheckWizard({
  assignmentId,
  type,
  dev,
}: {
  assignmentId: string;
  type: CheckType;
  dev?: DevPreview;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const step = useCheckinStore((s) => s.step);
  const error = useCheckinStore((s) => s.error);
  const expiresAt = useCheckinStore((s) => s.expiresAt);
  const resultVerdict = useCheckinStore((s) => s.result?.verdict ?? null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const fixture = !!dev && !dev.autoSubmit;
  const verb = type === "in" ? "check in" : "check out";

  useEffect(() => {
    const st = useCheckinStore.getState();
    st.init(assignmentId, type);
    resetMotion();
    if (dev) {
      void applyDevPreview(dev);
    } else if (readIntroSeen()) {
      // Platforms without a motion prompt can listen straight away; iOS waits for a tap.
      if (!motionNeedsGesture()) void startMotion();
      st.setStep("locating");
    } else {
      if (!motionNeedsGesture()) void startMotion();
      st.setStep("intro");
    }
    return () => {
      stopMotion();
      useCheckinStore.getState().reset();
    };
    // `dev` is a stable server-provided object per page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId, type]);

  // Re-request the challenge shortly before it lapses while the user is still working.
  useEffect(() => {
    if (!expiresAt || fixture) return;
    if (step !== "locating" && step !== "camera" && step !== "review") return;
    const id = setTimeout(() => void requestChallenge(false), Math.max(0, expiresAt - Date.now() - REFRESH_LEAD_MS));
    return () => clearTimeout(id);
  }, [expiresAt, step, fixture]);

  // Today's list must refetch once a visit exists.
  useEffect(() => {
    if (resultVerdict) void qc.invalidateQueries({ queryKey: ["me", "today"] });
  }, [resultVerdict, qc]);

  const leave = () => {
    void qc.invalidateQueries({ queryKey: ["me", "today"] });
    router.replace("/me");
  };

  const dark = step === "camera" && !error;
  const showBar = step !== "result" && step !== "submitting";

  return (
    <div
      className={cn(
        "fixed inset-0 z-40 flex h-dvh flex-col",
        dark ? "bg-black text-white" : "bg-background text-foreground",
      )}
    >
      <p className="sr-only" aria-live="polite" role="status">
        {error ? error.message : STEP_LABEL[step]}
      </p>

      <header className="flex h-14 shrink-0 items-center justify-between px-3 pt-[env(safe-area-inset-top)] box-content">
        {showBar ? (
          <button
            type="button"
            onClick={() => (error ? leave() : setConfirmOpen(true))}
            className="-ml-1 flex h-14 min-w-14 items-center gap-1.5 rounded-lg px-3 text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <XIcon className="size-5" aria-hidden />
            Cancel
          </button>
        ) : (
          <span className="h-14" />
        )}
        <ol className="flex items-center gap-2 pr-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <li
              key={i}
              className={cn(
                "h-2 rounded-full transition-all duration-300",
                i === DOT[step] ? "w-6" : "w-2",
                i <= DOT[step] ? (dark ? "bg-white" : "bg-forest") : dark ? "bg-white/30" : "bg-foreground/15",
              )}
            />
          ))}
        </ol>
      </header>

      {error ? (
        <div className="flex flex-1 flex-col px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex flex-1 flex-col justify-center gap-4">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
              <AlertCircleIcon className="size-8" aria-hidden />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight">Cannot {verb} right now</h1>
            <p role="alert" className="text-base text-muted-foreground">
              {error.message}
            </p>
          </div>
          <Button size="lg" className="h-14 w-full rounded-xl text-base" onClick={leave}>
            Back
          </Button>
        </div>
      ) : step === "intro" ? (
        <IntroStep verb={verb} onStart={() => useCheckinStore.getState().setStep("locating")} />
      ) : step === "locating" ? (
        <LocatingStep fixture={fixture} />
      ) : step === "camera" ? (
        <CameraStep />
      ) : step === "review" ? (
        <ReviewStep />
      ) : step === "submitting" ? (
        <SubmittingStep />
      ) : (
        <ResultStep onDone={leave} />
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Stop check-in?</AlertDialogTitle>
            <AlertDialogDescription>Nothing has been recorded yet. You can start again from Today.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-14 text-base">Keep going</AlertDialogCancel>
            <AlertDialogAction className="h-14 text-base" onClick={leave}>
              Stop
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
