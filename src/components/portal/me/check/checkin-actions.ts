import { ApiError, apiFetch } from "@/hooks/portal/use-list-query";
import { buildSubmitForm, friendlyCheckError } from "@/lib/portal/checkin-client";
import { motionVarianceNow } from "./motion-collector";
import { useCheckinStore, type CheckResult, type CheckVerdict } from "@/stores/checkin-store";

/** Network side of the wizard. Reads and writes the store directly; no React. */

interface ChallengeResponse {
  nonce: string;
  expiresAt: number;
  site?: { name: string; radiusM: number };
}

interface SubmitResponse {
  verdict: CheckVerdict;
  reasons: string[];
  serverTime: number;
  type: "in" | "out";
  site?: { name: string };
}

const store = () => useCheckinStore.getState();

/** Fetches a fresh challenge. On failure sets a blocking error (when `blocking`) and returns false. */
export async function requestChallenge(blocking = true): Promise<boolean> {
  const { assignmentId, type } = store();
  if (!assignmentId) return false;
  try {
    const res = await apiFetch<ChallengeResponse>("/api/portal/check/challenge", {
      method: "POST",
      body: JSON.stringify({ assignmentId, type }),
    });
    store().setChallenge(res.nonce, res.expiresAt, res.site?.name);
    return true;
  } catch (err) {
    if (blocking) {
      if (err instanceof ApiError) store().setError({ code: err.code, message: friendlyCheckError(err.code, err.message) });
      else store().setError({ code: "network", message: "Could not reach the server. Check your signal and try again." });
    }
    return false;
  }
}

interface XhrOutcome {
  status: number;
  body: unknown;
}

function xhrPost(url: string, form: FormData, onProgress: (p: number) => void): Promise<XhrOutcome> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.timeout = 30_000;
    xhr.responseType = "text";
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON */
      }
      resolve({ status: xhr.status, body });
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.ontimeout = () => reject(new Error("timeout"));
    xhr.onabort = () => reject(new Error("abort"));
    xhr.send(form);
  });
}

function errorOf(body: unknown): { code: string; message: string } {
  const e = (body as { error?: { code?: string; message?: string } } | null)?.error;
  return { code: e?.code ?? "unknown_error", message: e?.message ?? "Something went wrong" };
}

/** Uploads the captured photo. Handles the single automatic retry with a fresh challenge. */
export async function submitCheck(): Promise<void> {
  const s = store();
  if (!s.photoBlob || !s.nonce) {
    s.setNotice("Session expired. Retake the photo.");
    s.setStep("camera");
    return;
  }
  const blob = s.photoBlob;
  s.setNotice(null);
  s.setUploadProgress(0);
  s.setStep("submitting");

  const attempt = () => {
    const st = store();
    const form = buildSubmitForm({
      nonce: st.nonce ?? "",
      samples: st.samples,
      qrPayload: st.qrPayload,
      clientTime: Date.now(),
      motionVariance: motionVarianceNow() ?? st.motionVariance,
      blob,
    });
    return xhrPost("/api/portal/check/submit", form, (p) => store().setUploadProgress(p));
  };

  let outcome: XhrOutcome;
  try {
    outcome = await attempt();
    const code = outcome.status >= 400 ? errorOf(outcome.body).code : "";
    if (outcome.status >= 400 && (code === "challenge_invalid" || outcome.status === 401)) {
      if (!(await requestChallenge(false))) {
        throw new Error("network");
      }
      store().setUploadProgress(0);
      outcome = await attempt();
    }
  } catch {
    store().setNotice("Upload failed. Check your signal and try again.");
    store().setStep("review");
    // The old challenge may be spent; get a fresh one for the retry.
    void requestChallenge(false);
    return;
  }

  if (outcome.status >= 200 && outcome.status < 300) {
    const b = outcome.body as SubmitResponse;
    const result: CheckResult = {
      verdict: b.verdict,
      reasons: b.reasons ?? [],
      siteName: b.site?.name ?? store().siteName,
      serverTime: b.serverTime ?? Date.now(),
      type: b.type ?? store().type,
    };
    store().setResult(result);
    store().setStep("result");
    try {
      navigator.vibrate?.([30, 50, 30]);
    } catch {
      /* ignore */
    }
    return;
  }

  const err = errorOf(outcome.body);
  const message = friendlyCheckError(err.code, err.message);
  if (outcome.status === 413 || outcome.status === 415) {
    store().clearPhoto();
    store().setNotice(message);
    store().setStep("camera");
    void requestChallenge(false);
    return;
  }
  if (outcome.status === 400 || outcome.status === 401 || outcome.status >= 500) {
    // Validation, expired challenge after the retry, or a server fault: retake from a clean challenge.
    store().setNotice(outcome.status >= 500 ? "The server had a problem. Please try again." : message);
    store().setStep("review");
    void requestChallenge(false);
    return;
  }
  store().setError({ code: err.code, message });
  store().setStep("result");
}
