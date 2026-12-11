"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// Leaflet touches `window` on import: load the map in the browser only.
export const VisitMapLazy = dynamic(() => import("./visit-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full rounded-lg sm:h-80" />,
});
