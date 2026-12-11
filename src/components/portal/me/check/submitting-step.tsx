"use client";

import { UploadCloudIcon } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { useCheckinStore } from "@/stores/checkin-store";

export function SubmittingStep() {
  const progress = useCheckinStore((s) => s.uploadProgress);
  const sent = progress >= 100;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-8 text-center">
      <span className="flex size-20 items-center justify-center rounded-full bg-forest-light text-forest">
        <UploadCloudIcon className="size-9" aria-hidden />
      </span>
      <div className="space-y-1" aria-live="polite">
        <p className="text-xl font-semibold">{sent ? "Verifying…" : "Uploading photo…"}</p>
        <p className="text-sm text-muted-foreground">Please keep this screen open.</p>
      </div>
      <div className="w-full max-w-xs space-y-2">
        <Progress value={progress} className="gap-0 [&_[data-slot=progress-track]]:h-2.5">
          <span className="sr-only">Upload progress</span>
        </Progress>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground tabular-nums">
          {sent ? <Spinner className="size-4" /> : null}
          {progress}%
        </p>
      </div>
    </div>
  );
}
