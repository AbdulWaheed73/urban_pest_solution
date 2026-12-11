"use client";

import "leaflet/dist/leaflet.css";
import * as React from "react";
import L from "leaflet";
import Link from "next/link";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import { SITE_STATUS_LABEL, type SiteMapStatus } from "@/lib/portal/dashboard";

export interface SitesMapSite {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  lat: number;
  lng: number;
  status: SiteMapStatus;
}

// One accent colour (forest), everything else muted. Literal class strings so Tailwind keeps them.
const MARKER: Record<SiteMapStatus, { radius: number; weight: number; className: string }> = {
  on_site: { radius: 9, weight: 2, className: "stroke-white fill-forest" },
  visited_today: { radius: 8, weight: 2, className: "stroke-white fill-amber" },
  expected: { radius: 7, weight: 2.5, className: "stroke-muted-foreground fill-background" },
  idle: { radius: 6, weight: 1.5, className: "stroke-white fill-muted-foreground" },
};

// Draw quiet markers first so important ones sit on top.
const ORDER: SiteMapStatus[] = ["idle", "expected", "visited_today", "on_site"];

function FitSites({ sites }: { sites: SitesMapSite[] }) {
  const map = useMap();
  React.useEffect(() => {
    if (sites.length === 0) return;
    const bounds = L.latLngBounds(sites.map((s) => [s.lat, s.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
    // Refit only when the set of sites changes, not on every status refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by site ids on purpose
  }, [map, sites.map((s) => s.id).join(",")]);
  return null;
}

/** Active sites coloured by today's status. Browser-only (Leaflet). */
export default function SitesMap({ sites }: { sites: SitesMapSite[] }) {
  const sorted = [...sites].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  return (
    <MapContainer
      center={[30.3753, 69.3451]}
      zoom={5}
      scrollWheelZoom={false}
      className="z-0 h-72 w-full rounded-lg border md:h-96"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {sorted.map((s) => {
        const m = MARKER[s.status];
        return (
          <React.Fragment key={s.id}>
            {s.status === "on_site" && (
              <CircleMarker
                center={[s.lat, s.lng]}
                radius={17}
                interactive={false}
                pathOptions={{ weight: 0, fillOpacity: 0.2, className: "fill-forest" }}
              />
            )}
            <CircleMarker center={[s.lat, s.lng]} radius={m.radius} pathOptions={{ weight: m.weight, opacity: 1, fillOpacity: s.status === "idle" ? 0.6 : 1, className: m.className }}>
              <Popup>
                <div className="space-y-1 text-sm">
                  <p className="font-semibold leading-tight">
                    {s.clientName} · {s.name}
                  </p>
                  <p className="text-xs text-muted-foreground">{SITE_STATUS_LABEL[s.status]}</p>
                  <Link href={`/admin/clients/${s.clientId}?tab=sites`} className="text-xs font-medium text-forest underline underline-offset-2">
                    Open client sites
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          </React.Fragment>
        );
      })}
      <FitSites sites={sites} />
    </MapContainer>
  );
}
