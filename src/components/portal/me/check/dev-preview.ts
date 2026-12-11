import type { GpsSample } from "@/lib/portal/checkin-client";
import { useCheckinStore, type CheckStep, type CheckVerdict } from "@/stores/checkin-store";
import { requestChallenge, submitCheck } from "./checkin-actions";

/**
 * Dev-only QA hook (`?step=...&verdict=...&autoSubmit=1`). The server page only passes this in when
 * NODE_ENV !== "production". It pre-fills the store with fixture data so every step can be screenshotted
 * without a camera or GPS, and `autoSubmit` fires a real submit with a fixture JPEG.
 */
export interface DevPreview {
  step: CheckStep;
  verdict: CheckVerdict;
  autoSubmit: boolean;
}

function fixtureSamples(): GpsSample[] {
  const now = Date.now();
  return [14, 12, 11, 12, 13].map((accuracy, i) => ({
    lat: 24.8607 + i * 0.00002,
    lng: 67.0011 + i * 0.00001,
    accuracy,
    altitude: 12 + i,
    speed: 0,
    heading: null,
    timestamp: now - (5 - i) * 2500,
  }));
}

async function fixtureJpeg(): Promise<Blob> {
  const res = await fetch("/icon-192.png");
  const bmp = await createImageBitmap(await res.blob());
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
  if (!blob) throw new Error("jpeg encode failed");
  return blob;
}

export async function applyDevPreview(dev: DevPreview): Promise<void> {
  const st = useCheckinStore.getState();
  const { step, verdict, autoSubmit } = dev;
  st.setChallenge("dev-fixture-nonce", Date.now() + 110_000, "Main Plant");
  if (autoSubmit) {
    st.setSamples(fixtureSamples());
    st.setPhoto(await fixtureJpeg(), "", false);
    st.setStep("review");
    if (await requestChallenge(true)) await submitCheck();
    return;
  }
  if (step === "locating") st.setSamples(fixtureSamples().slice(0, 3));
  if (step === "review" || step === "result" || step === "submitting") {
    st.setSamples(fixtureSamples());
    st.setPhoto(await fixtureJpeg(), "UPS1.fixture.1.0000000000000000", true);
  }
  if (step === "submitting") st.setUploadProgress(62);
  if (step === "result") {
    st.setResult({
      verdict,
      reasons: verdict === "flagged" ? ["outside_radius", "poor_accuracy"] : verdict === "rejected" ? ["qr_wrong_site"] : [],
      siteName: "Main Plant",
      serverTime: Date.now(),
      type: st.type,
    });
  }
  st.setStep(step);
}
