import { create } from "zustand";
import type { GpsSample } from "@/lib/portal/checkin-client";

/** Check-in wizard state. UI state only; not persisted. */

export type CheckStep = "intro" | "locating" | "camera" | "review" | "submitting" | "result";
export type CheckType = "in" | "out";
export type CheckVerdict = "verified" | "flagged" | "rejected";

export interface CheckResult {
  verdict: CheckVerdict;
  reasons: string[];
  siteName: string | null;
  serverTime: number;
  type: CheckType;
}

export interface CheckError {
  code: string;
  message: string;
}

interface CheckinState {
  step: CheckStep;
  assignmentId: string | null;
  type: CheckType;
  siteName: string | null;
  nonce: string | null;
  expiresAt: number | null;
  samples: GpsSample[];
  gpsSkipped: boolean;
  motionVariance: number | null;
  qrPayload: string;
  qrDetected: boolean;
  photoBlob: Blob | null;
  previewUrl: string | null;
  uploadProgress: number;
  result: CheckResult | null;
  /** Blocking error (shown with a Back button). */
  error: CheckError | null;
  /** Soft notice shown on the camera / review step. */
  notice: string | null;

  init: (assignmentId: string, type: CheckType) => void;
  setStep: (step: CheckStep) => void;
  setChallenge: (nonce: string, expiresAt: number, siteName?: string | null) => void;
  addSample: (sample: GpsSample) => void;
  setSamples: (samples: GpsSample[], skipped?: boolean) => void;
  clearSamples: () => void;
  setMotionVariance: (v: number | null) => void;
  setPhoto: (blob: Blob, qrPayload: string, qrDetected: boolean) => void;
  clearPhoto: () => void;
  setUploadProgress: (p: number) => void;
  setResult: (result: CheckResult) => void;
  clearResult: () => void;
  setError: (error: CheckError | null) => void;
  setNotice: (notice: string | null) => void;
  reset: () => void;
}

const initial = {
  step: "intro" as CheckStep,
  assignmentId: null,
  type: "in" as CheckType,
  siteName: null,
  nonce: null,
  expiresAt: null,
  samples: [] as GpsSample[],
  gpsSkipped: false,
  motionVariance: null,
  qrPayload: "",
  qrDetected: false,
  photoBlob: null,
  previewUrl: null,
  uploadProgress: 0,
  result: null,
  error: null,
  notice: null,
};

function revoke(url: string | null) {
  if (url) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
  }
}

export const useCheckinStore = create<CheckinState>()((set, get) => ({
  ...initial,
  init: (assignmentId, type) => {
    revoke(get().previewUrl);
    set({ ...initial, assignmentId, type });
  },
  setStep: (step) => set({ step }),
  setChallenge: (nonce, expiresAt, siteName) =>
    set((s) => ({ nonce, expiresAt, siteName: siteName ?? s.siteName })),
  addSample: (sample) => set((s) => ({ samples: [...s.samples, sample] })),
  setSamples: (samples, skipped = false) => set({ samples, gpsSkipped: skipped }),
  clearSamples: () => set({ samples: [], gpsSkipped: false }),
  setMotionVariance: (motionVariance) => set({ motionVariance }),
  setPhoto: (photoBlob, qrPayload, qrDetected) => {
    revoke(get().previewUrl);
    set({ photoBlob, qrPayload, qrDetected, previewUrl: URL.createObjectURL(photoBlob) });
  },
  clearPhoto: () => {
    revoke(get().previewUrl);
    set({ photoBlob: null, previewUrl: null, qrPayload: "", qrDetected: false });
  },
  setUploadProgress: (uploadProgress) => set({ uploadProgress }),
  setResult: (result) => set({ result }),
  clearResult: () => set({ result: null }),
  setError: (error) => set({ error }),
  setNotice: (notice) => set({ notice }),
  reset: () => {
    revoke(get().previewUrl);
    set({ ...initial });
  },
}));
