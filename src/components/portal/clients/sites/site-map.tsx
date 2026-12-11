"use client";

import "leaflet/dist/leaflet.css";
import * as React from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

// Leaflet resolves default marker icons relative to its CSS, which bundlers break. Serve them from /public.
L.Icon.Default.mergeOptions({
  iconUrl: "/leaflet/marker-icon.png",
  iconRetinaUrl: "/leaflet/marker-icon-2x.png",
  shadowUrl: "/leaflet/marker-shadow.png",
});

export const DEFAULT_CENTER = { lat: 31.5204, lng: 74.3587 } as const;

export interface SiteMapProps {
  lat: number | null;
  lng: number | null;
  radiusM: number;
  onChange: (lat: number, lng: number) => void;
}

function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

function ClickToPlace({ onChange }: { onChange: SiteMapProps["onChange"] }) {
  useMapEvents({
    click(e) {
      onChange(round6(e.latlng.lat), round6(e.latlng.lng));
    },
  });
  return null;
}

/** Pans to the pin when it is set from outside the map (typed coordinates). */
function Follow({ lat, lng }: { lat: number | null; lng: number | null }) {
  const map = useMap();
  React.useEffect(() => {
    if (lat === null || lng === null) return;
    if (!map.getBounds().contains([lat, lng])) map.panTo([lat, lng]);
  }, [map, lat, lng]);
  return null;
}

export default function SiteMap({ lat, lng, radiusM, onChange }: SiteMapProps) {
  const hasPin = lat !== null && lng !== null;
  const centre = hasPin ? { lat, lng } : DEFAULT_CENTER;
  return (
    <MapContainer
      center={[centre.lat, centre.lng]}
      zoom={hasPin ? 17 : 12}
      scrollWheelZoom
      className="z-0 h-64 w-full rounded-lg border sm:h-80"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickToPlace onChange={onChange} />
      <Follow lat={lat} lng={lng} />
      {hasPin && (
        <>
          <Marker
            position={[lat, lng]}
            draggable
            eventHandlers={{
              dragend(e) {
                const p = (e.target as L.Marker).getLatLng();
                onChange(round6(p.lat), round6(p.lng));
              },
            }}
          />
          <Circle center={[lat, lng]} radius={radiusM} pathOptions={{ weight: 2, className: "stroke-forest fill-forest/15" }} />
        </>
      )}
    </MapContainer>
  );
}
