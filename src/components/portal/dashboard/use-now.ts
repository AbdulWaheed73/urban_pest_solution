"use client";

import * as React from "react";

/** Wall clock that ticks every `everyMs`. Starts at `initial` so server and first client render agree. */
export function useNow(initial: number, everyMs = 10_000): number {
  const [now, setNow] = React.useState(initial);
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}
