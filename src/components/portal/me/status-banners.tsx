"use client";

import { useEffect, useState } from "react";
import { InfoIcon, PlusSquareIcon, ShareIcon, ShieldAlertIcon, XIcon } from "lucide-react";
import { SignOutButton } from "@/components/shell/sign-out-button";
import { useMeStatus } from "@/hooks/portal/use-me";

const A2HS_KEY = "ups-a2hs-dismissed";

function isIosSafariBrowser(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return ios && safari;
}

function AddToHomeScreenHint() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      let dismissed = false;
      try {
        dismissed = localStorage.getItem(A2HS_KEY) === "1";
      } catch {
        /* storage blocked */
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only detection must run after mount
      setShow(!standalone && !dismissed && isIosSafariBrowser());
    } catch {
      /* ignore */
    }
  }, []);
  if (!show) return null;
  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(A2HS_KEY, "1");
    } catch {
      /* storage blocked */
    }
  };
  return (
    <section className="relative rounded-2xl bg-forest-light p-4 text-forest" aria-label="Install the app">
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full"
      >
        <XIcon className="size-4" />
      </button>
      <p className="pr-10 text-sm font-semibold">Add to Home Screen first, then sign in inside the app</p>
      <ol className="mt-2 space-y-1.5 text-sm">
        <li className="flex items-center gap-2">
          <ShareIcon className="size-4 shrink-0" aria-hidden /> Tap the Share button in Safari
        </li>
        <li className="flex items-center gap-2">
          <PlusSquareIcon className="size-4 shrink-0" aria-hidden /> Choose Add to Home Screen
        </li>
        <li>Open UPS Field from your Home Screen and sign in there</li>
      </ol>
    </section>
  );
}

export function StatusBanners() {
  const { data } = useMeStatus();
  return (
    <div className="space-y-3 empty:hidden">
      {data && data.deviceBound && !data.deviceMatches ? (
        <div role="alert" className="flex gap-3 rounded-2xl bg-destructive/10 p-4 text-destructive">
          <ShieldAlertIcon className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="space-y-1">
            <p className="text-sm font-semibold">This phone isn&apos;t your registered device</p>
            <p className="text-sm">This phone is not your registered device. Ask admin to reset it.</p>
          </div>
        </div>
      ) : null}
      {data && !data.deviceBound ? (
        <div className="space-y-3 rounded-2xl bg-forest-light p-4 text-forest">
          <div className="flex gap-3">
            <InfoIcon className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p className="text-sm font-semibold">Sign out and sign in again on this phone to register it</p>
          </div>
          <SignOutButton variant="outline" className="h-11 w-full bg-background" />
        </div>
      ) : null}
      <AddToHomeScreenHint />
    </div>
  );
}

