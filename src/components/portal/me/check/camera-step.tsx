"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CameraIcon, CameraOffIcon, CheckIcon, ScanLineIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { chooseCaptureSize, isLikelyIosSafari, isSitePayload } from "@/lib/portal/checkin-client";
import { cn } from "@/lib/utils";
import { useCheckinStore } from "@/stores/checkin-store";

type CamState = "starting" | "live" | "denied" | "nocamera" | "unsupported" | "error";

const SCAN_INTERVAL_MS = 250;
const SCAN_MAX_EDGE = 640;
const QR_STALE_MS = 1500;
const IS_DEV = process.env.NODE_ENV !== "production";

type JsQr = typeof import("jsqr").default;

async function openStream(): Promise<MediaStream> {
  const attempts: MediaStreamConstraints[] = [
    {
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    },
    { video: { facingMode: { ideal: "environment" } }, audio: false },
    { video: true, audio: false },
  ];
  let last: unknown;
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (e) {
      last = e;
      const name = (e as DOMException).name;
      // Permission problems will not be fixed by relaxing constraints.
      if (name === "NotAllowedError" || name === "SecurityError" || name === "NotFoundError") break;
    }
  }
  throw last;
}

function blobFromCanvas(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
}

export function CameraStep() {
  const notice = useCheckinStore((s) => s.notice);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastQr = useRef<{ data: string; at: number } | null>(null);
  const jsQrRef = useRef<JsQr | null>(null);
  const [state, setState] = useState<CamState>("starting");
  const [detected, setDetected] = useState(false);
  const [paused, setPaused] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  // Pause the camera while the tab is hidden; resume on return.
  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (paused) return;
    let cancelled = false;
    let raf = 0;
    let stream: MediaStream | null = null;
    const video = videoRef.current;

    const stop = () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      if (video) video.srcObject = null;
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState("unsupported");
        return;
      }
      setState("starting");
      try {
        stream = await openStream();
      } catch (e) {
        if (cancelled) return;
        const name = (e as DOMException).name;
        setState(
          name === "NotAllowedError" || name === "SecurityError"
            ? "denied"
            : name === "NotFoundError"
              ? "nocamera"
              : "error",
        );
        return;
      }
      if (cancelled || !video) {
        stop();
        return;
      }
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        /* autoplay is allowed for muted playsInline video; ignore interruptions */
      }
      if (cancelled) {
        stop();
        return;
      }
      setState("live");

      const jsQR = jsQrRef.current ?? (jsQrRef.current = (await import("jsqr")).default);
      if (cancelled) return;
      const canvas = scanCanvasRef.current ?? (scanCanvasRef.current = document.createElement("canvas"));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      let lastTick = 0;
      let wasDetected = false;
      const tick = (t: number) => {
        raf = requestAnimationFrame(tick);
        if (!ctx || t - lastTick < SCAN_INTERVAL_MS) return;
        lastTick = t;
        if (video.readyState < 2 || !video.videoWidth) return;
        const scale = Math.min(1, SCAN_MAX_EDGE / Math.max(video.videoWidth, video.videoHeight));
        const w = Math.round(video.videoWidth * scale);
        const h = Math.round(video.videoHeight * scale);
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);
        const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
        const now = Date.now();
        if (code && isSitePayload(code.data)) {
          lastQr.current = { data: code.data, at: now };
          if (!wasDetected) {
            wasDetected = true;
            try {
              navigator.vibrate?.(30);
            } catch {
              /* ignore */
            }
            setDetected(true);
          }
        } else if (wasDetected && lastQr.current && now - lastQr.current.at > QR_STALE_MS) {
          wasDetected = false;
          lastQr.current = null;
          setDetected(false);
        }
      };
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      cancelled = true;
      stop();
    };
  }, [paused, attempt]);

  const finish = useCallback(async (canvas: HTMLCanvasElement, hint: string | null) => {
    const st = useCheckinStore.getState();
    let payload = hint;
    if (!payload) {
      // No recent live decode: try once more on the full-resolution frame.
      try {
        const jsQR = jsQrRef.current ?? (jsQrRef.current = (await import("jsqr")).default);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          payload = jsQR(img.data, img.width, img.height)?.data ?? null;
        }
      } catch {
        /* decoding is best effort; the server decides */
      }
    }
    const blob = await blobFromCanvas(canvas);
    if (!blob) {
      st.setNotice("Could not capture the photo. Please try again.");
      return;
    }
    st.setNotice(null);
    st.setPhoto(blob, (payload ?? "").slice(0, 256), isSitePayload(payload));
    st.setStep("review");
  }, []);

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || busy) return;
    setBusy(true);
    try {
      const { width, height } = chooseCaptureSize(video.videoWidth, video.videoHeight);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.drawImage(video, 0, 0, width, height);
      const recent = lastQr.current && Date.now() - lastQr.current.at < 3000 ? lastQr.current.data : null;
      await finish(canvas, recent);
    } finally {
      setBusy(false);
    }
  }, [busy, finish]);

  /** Dev only: no getUserMedia on desktop, so pick an image file instead. */
  const onFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setBusy(true);
      try {
        const bmp = await createImageBitmap(file);
        const { width, height } = chooseCaptureSize(bmp.width, bmp.height);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(bmp, 0, 0, width, height);
        }
        await finish(canvas, null);
      } catch {
        useCheckinStore.getState().setNotice("That image could not be read.");
      } finally {
        setBusy(false);
      }
    },
    [finish],
  );

  const ios = typeof navigator !== "undefined" && isLikelyIosSafari(navigator.userAgent, navigator.maxTouchPoints);
  const showVideo = state === "live" || state === "starting";

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-black text-white">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        aria-label="Camera preview"
        className={cn("absolute inset-0 size-full object-cover", !showVideo && "hidden")}
      />

      {showVideo ? (
        <>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className={cn(
                "aspect-square w-[72vw] max-w-[340px] rounded-3xl border-[3px] shadow-[0_0_0_100vmax_rgba(0,0,0,0.5)] transition-colors duration-200",
                detected ? "border-amber" : "border-white/85",
              )}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-col items-center gap-2 px-4">
            <p className="rounded-full bg-black/55 px-4 py-2 text-sm font-medium backdrop-blur">
              Fit the site sticker inside the frame
            </p>
            {notice ? (
              <p role="alert" className="rounded-xl bg-white px-4 py-2 text-center text-sm font-medium text-destructive">
                {notice}
              </p>
            ) : null}
          </div>

          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {state === "starting" ? (
              <p className="flex items-center gap-2 rounded-full bg-black/55 px-4 py-2 text-sm backdrop-blur">
                <Spinner className="size-4" /> Starting camera…
              </p>
            ) : detected ? (
              <p className="flex items-center gap-1.5 rounded-full bg-amber px-4 py-2 text-sm font-semibold text-white">
                <CheckIcon className="size-4" aria-hidden /> Site sticker detected
              </p>
            ) : (
              <p className="flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-2 text-sm font-medium text-destructive">
                <ScanLineIcon className="size-4" aria-hidden /> No sticker detected. You can still capture
              </p>
            )}
            <button
              type="button"
              aria-label="Take photo"
              disabled={state !== "live" || busy}
              onClick={() => void capture()}
              className={cn(
                "flex size-[72px] items-center justify-center rounded-full border-4 bg-transparent p-1 transition-all active:scale-95 disabled:opacity-40",
                detected ? "border-amber" : "border-white",
              )}
            >
              <span className={cn("size-full rounded-full", detected ? "bg-amber" : "bg-white")} />
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-5 px-6 py-8">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-white/10">
            <CameraOffIcon className="size-8" aria-hidden />
          </span>
          {state === "denied" ? (
            <>
              <h1 className="text-2xl font-semibold">Camera is turned off</h1>
              <p className="text-white/80">
                {ios
                  ? "Open Settings, then Safari, then Camera, and choose Allow. Then come back and tap Retry."
                  : "Tap the lock icon next to the address bar, open Permissions and set Camera to Allow. Then tap Retry."}
              </p>
            </>
          ) : state === "nocamera" ? (
            <>
              <h1 className="text-2xl font-semibold">No camera found</h1>
              <p className="text-white/80">This phone did not report a camera. Try another browser.</p>
            </>
          ) : state === "unsupported" ? (
            <>
              <h1 className="text-2xl font-semibold">Camera not supported</h1>
              <p className="text-white/80">
                This browser cannot open the camera. Use Safari on iPhone or Chrome on Android.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold">Camera problem</h1>
              <p className="text-white/80">The camera could not start. Close other apps using it and tap Retry.</p>
            </>
          )}
          {notice ? (
            <p role="alert" className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-destructive">
              {notice}
            </p>
          ) : null}
          <div className="space-y-3 pb-[env(safe-area-inset-bottom)]">
            <Button
              size="lg"
              className="h-14 w-full rounded-xl bg-white text-base text-black hover:bg-white/90"
              onClick={() => setAttempt((a) => a + 1)}
            >
              Retry
            </Button>
            {IS_DEV && (state === "unsupported" || state === "nocamera") ? (
              <div className="space-y-2 rounded-xl border border-white/30 p-3">
                <p className="text-xs text-white/70">
                  Dev only: the file picker replaces the camera here. It is disabled in production.
                </p>
                <label className="flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/15 text-base font-medium">
                  <CameraIcon className="size-5" aria-hidden />
                  Choose a test photo
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(e) => void onFile(e.target.files?.[0])}
                  />
                </label>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
