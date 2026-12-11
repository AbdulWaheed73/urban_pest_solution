"use client";

import { CameraIcon, MapPinIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startMotion } from "./motion-collector";

export const INTRO_SEEN_KEY = "ups-checkin-intro-seen";

export function readIntroSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSeen() {
  try {
    localStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    /* private mode: the intro simply shows again next time */
  }
}

export function IntroStep({ onStart, verb }: { onStart: () => void; verb: string }) {
  return (
    <div className="flex flex-1 flex-col px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex-1 space-y-7">
        <div className="space-y-3">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight">Ready to {verb}?</h1>
          <p className="text-base text-muted-foreground">
            We&apos;ll confirm your location and take one photo of the site sticker.
          </p>
        </div>
        <ul className="space-y-4">
          <li className="flex items-start gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-forest-light text-forest">
              <MapPinIcon className="size-6" aria-hidden />
            </span>
            <div>
              <p className="font-semibold">Location</p>
              <p className="text-sm text-muted-foreground">
                Allow location access and keep the phone still for a few seconds.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-forest-light text-forest">
              <CameraIcon className="size-6" aria-hidden />
            </span>
            <div>
              <p className="font-semibold">Camera</p>
              <p className="text-sm text-muted-foreground">
                Allow camera access, then fit the QR sticker inside the frame.
              </p>
            </div>
          </li>
        </ul>
      </div>
      <Button
        size="lg"
        className="h-14 w-full rounded-xl text-base"
        onClick={() => {
          markIntroSeen();
          // Must run inside this tap: iOS only shows the motion prompt from a user gesture.
          void startMotion();
          onStart();
        }}
      >
        Start
      </Button>
    </div>
  );
}
