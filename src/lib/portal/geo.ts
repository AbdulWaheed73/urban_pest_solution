export interface LatLng {
  lat: number;
  lng: number;
}

const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function median(values: number[]): number {
  const s = [...values].sort((x, y) => x - y);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function medianPoint(samples: LatLng[]): LatLng {
  if (samples.length === 0) throw new Error("medianPoint requires at least one sample");
  return { lat: median(samples.map((s) => s.lat)), lng: median(samples.map((s) => s.lng)) };
}

export function withinRadius(distance: number, radiusM: number, accuracyM: number): boolean {
  return distance <= radiusM + accuracyM;
}
