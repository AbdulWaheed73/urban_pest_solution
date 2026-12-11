import { reasonLabel } from "./visit-labels";

/** Pure browser-side helpers for the check-in wizard (SPEC 5.2 steps 3-4). No DOM access at import time. */

export interface GpsSample {
  lat: number;
  lng: number;
  accuracy: number;
  altitude: number | null;
  speed: number | null;
  heading: number | null;
  timestamp: number;
}

export const TARGET_SAMPLES = 5;
export const MIN_SAMPLES = 3;
/** Once MIN_SAMPLES are in and the best fix is at least this good, stop sampling and move on. */
export const GOOD_ENOUGH_ACCURACY_M = 50;
/** How often to ask for a fresh fix (iOS only fires watchPosition on movement). */
export const GPS_POLL_MS = 1_000;
/** After this long without a usable fix, offer "Continue without location". */
export const SAMPLING_TIMEOUT_MS = 12_000;
export const MIN_MOTION_READINGS = 5;
export const QR_PREFIX = "UPS1.";

export function summariseSamples(samples: Pick<GpsSample, "accuracy">[]): {
  count: number;
  bestAccuracy: number | null;
  medianAccuracy: number | null;
} {
  if (samples.length === 0) return { count: 0, bestAccuracy: null, medianAccuracy: null };
  const acc = samples.map((s) => s.accuracy).sort((a, b) => a - b);
  const mid = acc.length >> 1;
  const medianAccuracy = acc.length % 2 ? acc[mid] : (acc[mid - 1] + acc[mid]) / 2;
  return { count: samples.length, bestAccuracy: acc[0], medianAccuracy };
}

/** Population variance of acceleration magnitudes; null when there are too few readings. */
export function motionVarianceFrom(accelMagnitudes: number[]): number | null {
  const v = accelMagnitudes.filter((n) => Number.isFinite(n));
  if (v.length < MIN_MOTION_READINGS) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length;
}

/** iPhone/iPad Safari (including iPadOS in desktop mode) but not Chrome/Firefox/Edge on iOS. */
export function isLikelyIosSafari(ua: string, maxTouchPoints = 0): boolean {
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  if (!ios) return false;
  return /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}

/** Scales (w,h) down so the long edge is at most maxEdge; never upscales. Whole pixels. */
export function chooseCaptureSize(videoW: number, videoH: number, maxEdge = 1600): { width: number; height: number } {
  if (!(videoW > 0) || !(videoH > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, maxEdge / Math.max(videoW, videoH));
  return { width: Math.max(1, Math.round(videoW * scale)), height: Math.max(1, Math.round(videoH * scale)) };
}

export function isSitePayload(data: string | null | undefined): data is string {
  return !!data && data.startsWith(QR_PREFIX);
}

export function buildSubmitForm(input: {
  nonce: string;
  samples: GpsSample[];
  qrPayload: string;
  clientTime: number;
  motionVariance: number | null;
  blob: Blob;
}): FormData {
  const fd = new FormData();
  fd.set("nonce", input.nonce);
  fd.set("samples", JSON.stringify(input.samples));
  fd.set("qrPayload", input.qrPayload);
  fd.set("clientTime", String(input.clientTime));
  fd.set("motionVariance", input.motionVariance === null ? "" : String(input.motionVariance));
  fd.set("photo", input.blob, "check.jpg");
  return fd;
}

export function positionToSample(p: GeolocationPosition): GpsSample {
  const c = p.coords;
  return {
    lat: c.latitude,
    lng: c.longitude,
    accuracy: c.accuracy,
    altitude: c.altitude ?? null,
    speed: c.speed ?? null,
    heading: c.heading ?? null,
    timestamp: p.timestamp,
  };
}

/** Friendly copy for server error codes on the check endpoints. */
export function friendlyCheckError(code: string, message: string): string {
  switch (code) {
    case "visit_already_open":
      return "You're already checked in here";
    case "no_open_visit":
      return "You're not checked in here yet";
    case "assignment_not_found":
      return "This site isn't assigned to you today";
    default:
      return message;
  }
}

const FRIENDLY_REASONS: Record<string, string> = {
  outside_radius: "You seem to be outside the site area",
  poor_accuracy: "Your phone's location was not accurate enough",
  no_gps: "We could not get your location",
  fingerprint: "Your location reading looked unusual",
  qr_invalid: "We could not read the site sticker",
  qr_wrong_site: "That sticker belongs to a different site",
};

/** Employee-facing sentence for a reason code; falls back to the admin label. */
export function friendlyReason(code: string): string {
  return FRIENDLY_REASONS[code] ?? reasonLabel(code);
}
