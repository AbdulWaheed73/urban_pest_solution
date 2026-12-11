"use client";

import { CheckCircle2Icon, MapPinIcon, ScanLineIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MIN_SAMPLES, summariseSamples } from "@/lib/portal/checkin-client";
import { cn } from "@/lib/utils";
import { useCheckinStore } from "@/stores/checkin-store";
import { submitCheck } from "./checkin-actions";

function Row({ icon, label, value, ok }: { icon: React.ReactNode; label: string; value: string; ok: boolean }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          ok ? "bg-amber/10 text-amber" : "bg-destructive/10 text-destructive",
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold">{value}</p>
      </div>
    </li>
  );
}

export function ReviewStep() {
  const previewUrl = useCheckinStore((s) => s.previewUrl);
  const qrDetected = useCheckinStore((s) => s.qrDetected);
  const samples = useCheckinStore((s) => s.samples);
  const notice = useCheckinStore((s) => s.notice);
  const type = useCheckinStore((s) => s.type);
  const summary = summariseSamples(samples);
  const hasGps = summary.count >= MIN_SAMPLES && summary.medianAccuracy !== null;
  const verb = type === "in" ? "check-in" : "check-out";

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <h1 className="text-2xl font-semibold tracking-tight">Review your photo</h1>
      <div className="overflow-hidden rounded-2xl bg-black ring-1 ring-foreground/10">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob: URL preview; project rule is plain <img>
          <img src={previewUrl} alt="Photo of the site sticker you just took" className="max-h-[38dvh] w-full object-contain" />
        ) : null}
      </div>
      <ul className="space-y-2.5">
        <Row
          ok={qrDetected}
          icon={<ScanLineIcon className="size-5" aria-hidden />}
          label="Sticker"
          value={qrDetected ? "Detected" : "Not detected"}
        />
        <Row
          ok={hasGps}
          icon={<MapPinIcon className="size-5" aria-hidden />}
          label="Location"
          value={
            hasGps
              ? `±${Math.round(summary.medianAccuracy ?? 0)} m · ${summary.count} samples`
              : "Not available · will be reviewed"
          }
        />
      </ul>
      {notice ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          {notice}
        </p>
      ) : null}
      <div className="mt-auto space-y-3 pt-2">
        <Button size="lg" className="h-14 w-full rounded-xl text-base" onClick={() => void submitCheck()}>
          <CheckCircle2Icon data-icon="inline-start" className="size-5" />
          Confirm {verb}
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="h-14 w-full rounded-xl text-base"
          onClick={() => {
            const st = useCheckinStore.getState();
            st.clearPhoto();
            st.setNotice(null);
            st.setStep("camera");
          }}
        >
          Retake
        </Button>
      </div>
    </div>
  );
}
