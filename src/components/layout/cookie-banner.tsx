"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Cookie, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "ups-cookie-notice-dismissed";

/**
 * Cookie notice. The site sets no tracking cookies — both analytics tools
 * (Cloudflare Web Analytics, Vercel Analytics) are cookie-free — so this is
 * an informational notice with a single dismiss, not a consent gate.
 * If a cookie-based tool is ever added (e.g. Google Analytics, Meta Pixel),
 * it must only load after an explicit "Accept" here.
 */
// In-memory fallback so "Got it" still hides the notice when storage is
// blocked (private mode etc.); it just shows again on the next visit.
let dismissedThisSession = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isDismissed() {
  if (dismissedThisSession) return true;
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function dismiss() {
  dismissedThisSession = true;
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Nothing to persist to.
  }
  listeners.forEach((l) => l());
}

export function CookieBanner() {
  // Server snapshot is "dismissed", so the banner never flashes into the
  // static HTML — it appears after hydration only for first-time visitors.
  const visible = !useSyncExternalStore(subscribe, isDismissed, () => true);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[45] mx-auto max-w-md rounded-2xl border border-black/5 bg-white p-5 shadow-2xl shadow-black/10 animate-in fade-in slide-in-from-bottom-4 duration-500 md:inset-x-auto md:bottom-6 md:left-6"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss cookie notice"
        className="absolute right-3 top-3 rounded-md p-1 text-slate-mid transition-colors hover:bg-black/5 hover:text-charcoal"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-light">
          <Cookie className="h-5 w-5 text-forest" />
        </div>
        <div className="pr-4">
          <p className="mb-1 text-sm font-semibold text-charcoal">We respect your privacy</p>
          <p className="text-xs leading-relaxed text-slate-mid">
            We don&apos;t use tracking or advertising cookies. Our cookie-free analytics
            only count visits to help us improve the site.{" "}
            <Link href="/privacy-policy" className="font-medium text-forest hover:underline">
              Privacy Policy
            </Link>
          </p>
        </div>
      </div>
      <Button
        onClick={dismiss}
        size="sm"
        className="mt-4 w-full bg-forest text-white hover:bg-forest-dark"
      >
        Got it
      </Button>
    </div>
  );
}
