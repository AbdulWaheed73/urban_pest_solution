import { motionVarianceFrom } from "@/lib/portal/checkin-client";

/**
 * Module-level devicemotion collector so readings keep accumulating across wizard steps.
 * iOS needs `DeviceMotionEvent.requestPermission()` from a user gesture, so `startMotion()` is
 * called from the Start / Continue tap handlers (and once on mount for platforms without a prompt).
 */

type MotionCtor = typeof DeviceMotionEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

const MAX_READINGS = 600;
let readings: number[] = [];
let listening = false;

function onMotion(e: DeviceMotionEvent) {
  const a = e.accelerationIncludingGravity ?? e.acceleration;
  if (!a || a.x === null || a.y === null || a.z === null) return;
  readings.push(Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z));
  if (readings.length > MAX_READINGS) readings.splice(0, readings.length - MAX_READINGS);
}

export function motionNeedsGesture(): boolean {
  if (typeof window === "undefined") return false;
  const ctor = (window as unknown as { DeviceMotionEvent?: MotionCtor }).DeviceMotionEvent;
  return typeof ctor?.requestPermission === "function";
}

/** Returns true when readings are (or will be) collected. Never throws. */
export async function startMotion(): Promise<boolean> {
  if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) return false;
  if (listening) return true;
  const ctor = (window as unknown as { DeviceMotionEvent: MotionCtor }).DeviceMotionEvent;
  if (typeof ctor.requestPermission === "function") {
    try {
      if ((await ctor.requestPermission()) !== "granted") return false;
    } catch {
      return false;
    }
  }
  window.addEventListener("devicemotion", onMotion);
  listening = true;
  return true;
}

export function stopMotion() {
  if (typeof window !== "undefined") window.removeEventListener("devicemotion", onMotion);
  listening = false;
}

export function resetMotion() {
  readings = [];
}

export function motionVarianceNow(): number | null {
  return motionVarianceFrom(readings);
}
