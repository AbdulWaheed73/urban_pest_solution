export const FLAG_THRESHOLD = 60;

export interface FingerprintSample {
  lat: number;
  lng: number;
  accuracy: number;
  altitude: number | null;
  speed: number | null;
  heading: number | null;
  timestamp: number;
}

export interface FingerprintInput {
  samples: FingerprintSample[];
  /** null = permission denied / unavailable */
  motionVariance: number | null;
  previousPointsAtSite: Array<{ lat: number; lng: number }>;
  clientTimeMs: number | null;
  serverTimeMs: number;
}

export interface FingerprintResult {
  score: number;
  reasons: string[];
}

const ROUND_ACCURACIES = new Set([1, 5, 10, 20, 50, 100]);
const MOTION_EPSILON = 0.01;
const SKEW_MS = 5 * 60 * 1000;

const key6 = (lat: number, lng: number) => `${lat.toFixed(6)},${lng.toFixed(6)}`;

export function scoreFingerprint(input: FingerprintInput): FingerprintResult {
  const { samples, motionVariance, previousPointsAtSite, clientTimeMs, serverTimeMs } = input;
  let score = 0;
  const reasons: string[] = [];
  const add = (points: number, code: string) => {
    score += points;
    reasons.push(code);
  };

  if (samples.length > 0) {
    const first = key6(samples[0].lat, samples[0].lng);
    if (samples.every((s) => key6(s.lat, s.lng) === first)) add(40, "identical_samples");

    const acc0 = samples[0].accuracy;
    if (samples.every((s) => s.accuracy === acc0)) {
      add(15, "identical_accuracy");
    }
    if (samples.every((s) => ROUND_ACCURACIES.has(s.accuracy))) add(10, "round_accuracy");
    if (samples.some((s) => s.accuracy < 3)) add(15, "implausible_accuracy");

    if (samples.every((s) => s.altitude === null && s.speed === null && s.heading === null)) {
      add(10, "no_altitude_speed_heading");
    }
  }

  if (motionVariance !== null && motionVariance < MOTION_EPSILON) add(15, "no_motion");

  if (samples.length > 0 && previousPointsAtSite.length > 0) {
    const prev = new Set(previousPointsAtSite.map((p) => key6(p.lat, p.lng)));
    if (samples.some((s) => prev.has(key6(s.lat, s.lng)))) add(25, "repeat_of_previous_fix");
  }

  if (clientTimeMs !== null && Math.abs(clientTimeMs - serverTimeMs) > SKEW_MS) {
    add(10, "clock_skew");
  }

  return { score: Math.min(100, score), reasons };
}
