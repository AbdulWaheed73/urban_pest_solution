import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/portal/format";
import { cn } from "@/lib/utils";

export type PhotoVerdict = "verified" | "flagged" | "rejected";

export interface PhotoStampProps {
  src: string;
  alt: string;
  site: string;
  employee: string;
  timeMs: number;
  verdict?: PhotoVerdict;
  className?: string;
}

const VERDICT: Record<PhotoVerdict, { label: string; variant: "default" | "secondary" | "destructive"; className?: string }> = {
  verified: { label: "Verified", variant: "default", className: "bg-amber text-white" },
  flagged: { label: "Flagged", variant: "secondary" },
  rejected: { label: "Rejected", variant: "destructive", className: "bg-destructive text-white" },
};

/** Check-in photo with the site / time / employee stamp drawn in the UI (not burned into the image). */
export function PhotoStamp({ src, alt, site, employee, timeMs, verdict, className }: PhotoStampProps) {
  const v = verdict ? VERDICT[verdict] : null;
  return (
    <figure className={cn("relative overflow-hidden rounded-xl bg-muted", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- project rule: plain img, never next/image */}
      <img src={src} alt={alt} loading="lazy" className="block aspect-[4/3] size-full object-cover" />
      {v && (
        <Badge variant={v.variant} className={cn("absolute top-2 right-2", v.className)}>
          {v.label}
        </Badge>
      )}
      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-3 pt-10 text-white">
        <p className="truncate text-sm font-semibold">{site}</p>
        <p className="truncate text-xs opacity-90">
          {formatDateTime(timeMs)} · {employee}
        </p>
      </figcaption>
    </figure>
  );
}
