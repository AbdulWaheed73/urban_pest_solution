"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LocateOffIcon, MapPinIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useNow } from "@/hooks/portal/use-me";
import {
  GOOD_ENOUGH_ACCURACY_M,
  GPS_POLL_MS,
  MIN_SAMPLES,
  SAMPLING_TIMEOUT_MS,
  TARGET_SAMPLES,
  isLikelyIosSafari,
  positionToSample,
  summariseSamples,
} from "@/lib/portal/checkin-client";
import { useCheckinStore } from "@/stores/checkin-store";
import { requestChallenge } from "./checkin-actions";
import { startMotion } from "./motion-collector";

const GEO_OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 };

function qualityLabel(m: number | null): string {
  if (m === null) return "Waiting for GPS";
  if (m <= 20) return "Excellent signal";
  if (m <= 50) return "Good signal";
  if (m <= 100) return "Fair signal";
  return "Weak signal";
}

function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function DeniedPanel({ onRetry, onSkip }: { onRetry: () => void; onSkip: () => void }) {
  const ios = typeof navigator !== "undefined" && isLikelyIosSafari(navigator.userAgent, navigator.maxTouchPoints);
  return (
    <div className="flex flex-1 flex-col px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex-1 space-y-5">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <LocateOffIcon className="size-8" aria-hidden />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Location is turned off</h1>
        <p className="text-muted-foreground">
          Allow location for this site so we can confirm you are on site.
        </p>
        <ol className="list-decimal space-y-2 rounded-2xl bg-card p-4 pl-9 text-sm ring-1 ring-foreground/10">
          {ios ? (
            <>
              <li>Open Settings, then Privacy &amp; Security, then Location Services.</li>
              <li>Tap Safari Websites and choose &quot;While Using&quot;.</li>
              <li>Come back here and tap Try again.</li>
            </>
          ) : (
            <>
              <li>Tap the lock icon next to the address bar.</li>
              <li>Open Permissions and set Location to Allow.</li>
              <li>Come back here and tap Try again.</li>
            </>
          )}
        </ol>
      </div>
      <div className="space-y-3">
        <Button size="lg" className="h-14 w-full rounded-xl text-base" onClick={onRetry}>
          Try again
        </Button>
        <Button size="lg" variant="outline" className="h-14 w-full rounded-xl text-base" onClick={onSkip}>
          Continue without location
        </Button>
        <p className="text-center text-xs text-muted-foreground">Without location your check-in is sent for review.</p>
      </div>
    </div>
  );
}

/** `fixture` (dev preview only): render the store as-is, no challenge, no GPS. */
export function LocatingStep({ fixture = false }: { fixture?: boolean }) {
  const samples = useCheckinStore((s) => s.samples);
  const expiresAt = useCheckinStore((s) => s.expiresAt);
  const [denied, setDenied] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const now = useNow(true);
  const advanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (fixture) return;
    let cancelled = false;
    let watchId: number | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let tick: ReturnType<typeof setInterval> | null = null;
    const seen = new Set<number>();

    const stopGps = () => {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      if (poll) clearInterval(poll);
      poll = null;
    };

    const onFix = (p: GeolocationPosition) => {
      if (cancelled || seen.has(p.timestamp)) return;
      const st = useCheckinStore.getState();
      if (st.samples.length >= TARGET_SAMPLES) return;
      seen.add(p.timestamp);
      st.addSample(positionToSample(p));
      const after = summariseSamples(useCheckinStore.getState().samples);
      const enough =
        after.count >= TARGET_SAMPLES ||
        (after.count >= MIN_SAMPLES && after.bestAccuracy !== null && after.bestAccuracy <= GOOD_ENOUGH_ACCURACY_M);
      if (enough) {
        stopGps();
        // Brief pause so the final count is visible, then move on.
        advanceRef.current = setTimeout(() => {
          if (!cancelled) useCheckinStore.getState().setStep("camera");
        }, 500);
      }
    };
    const onErr = (e: GeolocationPositionError) => {
      if (cancelled) return;
      if (e.code === e.PERMISSION_DENIED) {
        stopGps();
        setDenied(true);
      }
      // POSITION_UNAVAILABLE / TIMEOUT: keep waiting, the user can continue without location.
    };

    (async () => {
      const st = useCheckinStore.getState();
      st.clearSamples();
      st.setError(null);
      // Challenge first so a device or assignment problem shows immediately.
      if (!(await requestChallenge(true)) || cancelled) return;
      if (!("geolocation" in navigator)) {
        setDenied(true);
        return;
      }
      const start = Date.now();
      tick = setInterval(() => setElapsed(Date.now() - start), 250);
      watchId = navigator.geolocation.watchPosition(onFix, onErr, GEO_OPTIONS);
      // iOS only fires watchPosition on movement; poll so a still phone still yields samples.
      poll = setInterval(() => navigator.geolocation.getCurrentPosition(onFix, onErr, GEO_OPTIONS), GPS_POLL_MS);
    })();

    return () => {
      cancelled = true;
      stopGps();
      if (tick) clearInterval(tick);
      if (advanceRef.current) clearTimeout(advanceRef.current);
    };
  }, [attempt, fixture]);

  const summary = useMemo(() => summariseSamples(samples), [samples]);
  const count = summary.count;
  const ready = count >= MIN_SAMPLES;
  const timedOut = elapsed >= SAMPLING_TIMEOUT_MS;

  const proceed = () => {
    void startMotion(); // iOS: this tap is the gesture if the intro was skipped.
    useCheckinStore.getState().setStep("camera");
  };
  const skip = () => {
    useCheckinStore.getState().setSamples([], true);
    void startMotion();
    useCheckinStore.getState().setStep("camera");
  };

  if (denied) return <DeniedPanel onRetry={() => {
          setDenied(false);
          setElapsed(0);
          setAttempt((a) => a + 1);
        }} onSkip={skip} />;

  const left = expiresAt ? expiresAt - now : null;

  return (
    <div className="flex flex-1 flex-col px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-1 flex-col items-center justify-center gap-7 text-center">
        <div className="relative flex size-28 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-forest/15 [animation-duration:2s]" />
          <span className="absolute inset-3 animate-ping rounded-full bg-forest/20 [animation-delay:0.6s] [animation-duration:2s]" />
          <span className="relative flex size-20 items-center justify-center rounded-full bg-forest text-white shadow-lg">
            <MapPinIcon className="size-9" aria-hidden />
          </span>
        </div>

        <div className="space-y-1" aria-live="polite">
          <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Accuracy</p>
          <p className="text-5xl font-semibold tracking-tight tabular-nums">
            {summary.bestAccuracy === null ? "—" : `±${Math.round(summary.bestAccuracy)} m`}
          </p>
          <p className="text-sm text-muted-foreground">{qualityLabel(summary.bestAccuracy)}</p>
        </div>

        <div className="w-full max-w-xs space-y-2">
          <Progress value={(Math.min(count, TARGET_SAMPLES) / TARGET_SAMPLES) * 100} className="gap-0 [&_[data-slot=progress-track]]:h-2.5">
            <span className="sr-only">GPS readings collected</span>
          </Progress>
          <div className="flex justify-between text-sm text-muted-foreground tabular-nums">
            <span>
              {Math.min(count, MIN_SAMPLES)} of {MIN_SAMPLES} readings
            </span>
            <span>{Math.floor(elapsed / 1000)}s</span>
          </div>
        </div>

        <p className="text-base font-medium">
          {timedOut && !ready ? "Still waiting for GPS. Try stepping outside or near a window." : "Keep the phone still"}
        </p>
      </div>

      <div className="space-y-3">
        {left !== null ? (
          <p className="text-center text-xs text-muted-foreground tabular-nums">
            {left > 0 ? `Check-in window ${clock(left)}` : "Refreshing check-in window…"}
          </p>
        ) : null}
        <Button size="lg" className="h-14 w-full rounded-xl text-base" disabled={!ready} onClick={proceed}>
          Continue
        </Button>
        {timedOut && !ready ? (
          <Button size="lg" variant="outline" className="h-14 w-full rounded-xl text-base" onClick={skip}>
            Continue without location
          </Button>
        ) : null}
      </div>
    </div>
  );
}
