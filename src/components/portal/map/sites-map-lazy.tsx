"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// Leaflet touches `window` on import: load the map in the browser only.
export const SitesMapLazy = dynamic(() => import("./sites-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full rounded-lg md:h-96" />,
});
