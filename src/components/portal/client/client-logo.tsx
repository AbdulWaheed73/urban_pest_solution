import { initials } from "@/lib/portal/format";
import { cn } from "@/lib/utils";

/** Client's own logo (access-checked route) with an initials tile fallback. */
export function ClientLogo({
  clientId,
  name,
  hasLogo,
  className,
}: {
  clientId: string;
  name: string;
  hasLogo: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-card text-sm font-semibold text-forest",
        className,
      )}
    >
      {hasLogo ? (
        // eslint-disable-next-line @next/next/no-img-element -- project rule: plain img
        <img src={`/api/portal/files/logo/${clientId}`} alt={`${name} logo`} className="size-full object-contain p-1" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
