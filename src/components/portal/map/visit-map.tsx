"use client";

import "leaflet/dist/leaflet.css";
import * as React from "react";
import L from "leaflet";
import { Circle, CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap } from "react-leaflet";

// Leaflet resolves default marker icons relative to its CSS, which bundlers break. Serve them from /public.
L.Icon.Default.mergeOptions({
  iconUrl: "/leaflet/marker-icon.png",
  iconRetinaUrl: "/leaflet/marker-icon-2x.png",
  shadowUrl: "/leaflet/marker-shadow.png",
});

export interface VisitMapPoint {
  lat: number;
  lng: number;
  accuracyM: number | null;
  label: string;
  /** Raw GPS samples behind this fix, drawn as small dots. */
  samples?: Array<{ lat: number; lng: number }>;
}

export interface VisitMapProps {
  site: { lat: number; lng: number; radiusM: number; name: string };
  /** Reported (median) fixes, e.g. check-in and check-out. */
  points: VisitMapPoint[];
}

/**
 * Bounds of a circle computed geometrically. `L.circle(...).getBounds()` only
 * works once the circle is attached to a map (it needs the map's projection),
 * so calling it on a detached circle throws in production.
 */
function circleBounds(lat: number, lng: number, radiusM: number): L.LatLngBounds {
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  return L.latLngBounds([lat - dLat, lng - dLng], [lat + dLat, lng + dLng]);
}

function FitAll({ site, points }: VisitMapProps) {
  const map = useMap();
  React.useEffect(() => {
    const bounds = circleBounds(site.lat, site.lng, site.radiusM);
    for (const p of points) {
      bounds.extend(circleBounds(p.lat, p.lng, Math.max(p.accuracyM ?? 0, 5)));
    }
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 18 });
  }, [map, site, points]);
  return null;
}

/** Site marker with its radius plus the reported fix(es) with accuracy circles. Browser-only (Leaflet). */
export default function VisitMap({ site, points }: VisitMapProps) {
  return (
    <MapContainer
      center={[site.lat, site.lng]}
      zoom={17}
      scrollWheelZoom={false}
      className="z-0 h-64 w-full rounded-lg border sm:h-80"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Marker position={[site.lat, site.lng]}>
        <Tooltip>{site.name}</Tooltip>
      </Marker>
      <Circle
        center={[site.lat, site.lng]}
        radius={site.radiusM}
        pathOptions={{ weight: 2, className: "stroke-forest fill-forest/15" }}
      />
      {points.map((p) => (
        <React.Fragment key={p.label}>
          {p.accuracyM !== null && (
            <Circle
              center={[p.lat, p.lng]}
              radius={p.accuracyM}
              pathOptions={{ weight: 1, dashArray: "4", className: "stroke-destructive fill-destructive/10" }}
            />
          )}
          {p.samples?.map((s, i) => (
            <CircleMarker
              key={i}
              center={[s.lat, s.lng]}
              radius={3}
              pathOptions={{ weight: 1, className: "stroke-destructive fill-destructive/40" }}
            />
          ))}
          <CircleMarker
            center={[p.lat, p.lng]}
            radius={7}
            pathOptions={{ weight: 2, className: "stroke-white fill-destructive" }}
          >
            <Tooltip>{p.label}</Tooltip>
          </CircleMarker>
        </React.Fragment>
      ))}
      <FitAll site={site} points={points} />
    </MapContainer>
  );
}
