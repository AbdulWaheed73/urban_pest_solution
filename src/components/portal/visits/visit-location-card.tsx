"use client";

import * as React from "react";
import { SectionCard } from "@/components/portal";
import { VisitMapLazy } from "@/components/portal/map/visit-map-lazy";
import type { VisitMapPoint } from "@/components/portal/map/visit-map";
import { Badge } from "@/components/ui/badge";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { VisitAdminDetail, VisitEventDetail } from "@/lib/portal/data/visits-admin";
import { FLAG_THRESHOLD } from "@/lib/portal/fingerprint";
import { formatBytes, formatDateTime } from "@/lib/portal/format";
import { duplicatePhotoId, reasonLabel } from "@/lib/portal/visit-labels";

type Site = VisitAdminDetail["site"];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium break-words">{children}</dd>
    </div>
  );
}

const dash = <span className="font-normal text-muted-foreground">Not recorded</span>;

function fingerprintReasons(e: VisitEventDetail): string[] {
  const r = e.fingerprintJson.reasons;
  return Array.isArray(r) ? r.filter((x): x is string => typeof x === "string") : [];
}

function samplesOf(e: VisitEventDetail): Array<{ lat: number; lng: number }> {
  const s = e.fingerprintJson.samples;
  if (!Array.isArray(s)) return [];
  return s.flatMap((x) => {
    const o = x as { lat?: unknown; lng?: unknown };
    return typeof o.lat === "number" && typeof o.lng === "number" ? [{ lat: o.lat, lng: o.lng }] : [];
  });
}

function qrResult(e: VisitEventDetail, site: Site): { label: string; ok: boolean } {
  if (e.qrValid && (!e.qrSiteId || e.qrSiteId === site.id)) return { label: "Valid", ok: true };
  if (e.qrSiteId && e.qrSiteId !== site.id) return { label: "Wrong site", ok: false };
  return { label: "Invalid", ok: false };
}

function photoState(e: VisitEventDetail): React.ReactNode {
  const p = e.photo;
  if (!p) return dash;
  if (p.processError) return <span className="text-destructive">Failed: {p.processError}</span>;
  if (!p.processedAt) return "Waiting to be checked";
  return `Checked ${formatDateTime(p.processedAt)}`;
}

function EventDetails({ event, site }: { event: VisitEventDetail; site: Site }) {
  const qr = qrResult(event, site);
  const fpReasons = fingerprintReasons(event);
  const skewMs = event.clientTime !== null ? event.clientTime - event.serverTime : null;
  const flagged = event.fingerprintScore >= FLAG_THRESHOLD;
  return (
    <div className="space-y-4">
      <dl className="divide-y">
        <Row label="Distance from site">{event.distanceM !== null ? `${Math.round(event.distanceM)} m` : dash}</Row>
        <Row label="GPS accuracy">{event.accuracyM !== null ? `± ${Math.round(event.accuracyM)} m` : dash}</Row>
        <Row label="Allowed radius">{site.radiusM} m</Row>
        <Row label="QR sticker">
          <Badge variant={qr.ok ? "secondary" : "destructive"} className={qr.ok ? "bg-forest/10 text-forest" : undefined}>
            {qr.label}
          </Badge>{" "}
          <span className="font-normal text-muted-foreground">sticker v{site.qrVersion}</span>
        </Row>
        <Row label="Clock difference">
          {skewMs === null
            ? dash
            : Math.abs(skewMs) < 1000
              ? "In sync"
              : `${Math.round(Math.abs(skewMs) / 1000 / 60 * 10) / 10} min ${skewMs > 0 ? "ahead" : "behind"} server`}
        </Row>
        <Row label="Photo">
          {event.photo ? `${event.photo.width}×${event.photo.height}, ${formatBytes(event.photo.sizeBytes)}` : dash}
        </Row>
        <Row label="Photo check">{photoState(event)}</Row>
      </dl>
      <Progress value={event.fingerprintScore} className="gap-2">
        <ProgressLabel>GPS pattern score</ProgressLabel>
        <ProgressValue>{() => `${event.fingerprintScore} / 100${flagged ? " (flags the visit)" : ""}`}</ProgressValue>
      </Progress>
      {event.reasons.length + fpReasons.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Reasons">
          {[...new Set([...event.reasons, ...fpReasons])].map((r) => (
            <li key={r}>
              <Badge variant="outline" className="font-normal" title={duplicatePhotoId(r) ?? undefined}>
                {reasonLabel(r)}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No warnings on this check.</p>
      )}
    </div>
  );
}

export function VisitLocationCard({
  site,
  checkIn,
  checkOut,
}: {
  site: Site;
  checkIn: VisitEventDetail | null;
  checkOut: VisitEventDetail | null;
}) {
  const points = React.useMemo<VisitMapPoint[]>(
    () =>
      ([
        [checkIn, "Check-in"],
        [checkOut, "Check-out"],
      ] as const).flatMap(([e, label]) =>
        e && e.lat !== null && e.lng !== null
          ? [{ lat: e.lat, lng: e.lng, accuracyM: e.accuracyM, label, samples: samplesOf(e) }]
          : [],
      ),
    [checkIn, checkOut],
  );
  const siteProp = React.useMemo(
    () => ({ lat: site.lat, lng: site.lng, radiusM: site.radiusM, name: site.name }),
    [site],
  );

  return (
    <SectionCard title="Location" description={site.address}>
      <div className="space-y-4">
        <VisitMapLazy site={siteProp} points={points} />
        {points.length === 0 && <p className="text-sm text-muted-foreground">No GPS reading was reported for this visit.</p>}
        {checkIn && checkOut ? (
          <Tabs defaultValue="in" className="gap-3">
            <TabsList>
              <TabsTrigger value="in">Check-in</TabsTrigger>
              <TabsTrigger value="out">Check-out</TabsTrigger>
            </TabsList>
            <TabsContent value="in">
              <EventDetails event={checkIn} site={site} />
            </TabsContent>
            <TabsContent value="out">
              <EventDetails event={checkOut} site={site} />
            </TabsContent>
          </Tabs>
        ) : checkIn ? (
          <EventDetails event={checkIn} site={site} />
        ) : null}
      </div>
    </SectionCard>
  );
}
