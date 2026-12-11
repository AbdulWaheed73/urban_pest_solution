"use client";

import { useSyncExternalStore } from "react";
import { EyeIcon, ImageIcon, ShieldCheckIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const KEY = "ups-client-welcome-dismissed";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** First-visit explainer. Hidden on the server render and when dismissed. */
export function WelcomeCard() {
  const dismissed = useSyncExternalStore(subscribe, read, () => true);
  if (dismissed) return null;
  return (
    <Card className="relative border-forest/20 bg-forest-light/40 p-4 md:p-6">
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2"
        aria-label="Dismiss"
        onClick={() => {
          try {
            window.localStorage.setItem(KEY, "1");
          } catch {
            /* storage unavailable: dismissal lasts until reload */
          }
          listeners.forEach((l) => l());
        }}
      >
        <XIcon />
      </Button>
      <h2 className="font-heading text-base font-semibold">What you will find here</h2>
      <ul className="mt-3 grid gap-3 text-sm md:grid-cols-3">
        <li className="flex gap-3">
          <EyeIcon className="mt-0.5 size-4 shrink-0 text-forest" />
          <span>See which technician is on your premises, and when they arrived and left.</span>
        </li>
        <li className="flex gap-3">
          <ImageIcon className="mt-0.5 size-4 shrink-0 text-forest" />
          <span>Every visit comes with a time-stamped photo taken on site.</span>
        </li>
        <li className="flex gap-3">
          <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-forest" />
          <span>Confirm each visit, or let us know if something does not look right.</span>
        </li>
      </ul>
    </Card>
  );
}
