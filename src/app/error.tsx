"use client"; // Error boundaries must be Client Components

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-32 text-center">
      <AlertTriangle className="mb-6 h-16 w-16 text-forest" />
      <h1 className="mb-3 text-4xl font-bold text-charcoal">Something went wrong</h1>
      <p className="mb-8 max-w-md text-slate-mid">
        We couldn&apos;t load this page. Please try again — if the problem continues,
        give us a call.
      </p>
      <div className="flex gap-3">
        <Button
          onClick={() => unstable_retry()}
          className="bg-forest text-white hover:bg-forest-dark"
        >
          Try Again
        </Button>
        <Button render={<Link href="/" />} variant="outline">
          Return Home
        </Button>
      </div>
    </div>
  );
}
