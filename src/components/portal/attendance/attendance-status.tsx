import { cn } from "@/lib/utils";
import type { DayStatus } from "@/lib/portal/money";

export const STATUS_META: Record<DayStatus, { label: string; chip: string; code: string }> = {
  present: { label: "Present", code: "P", chip: "bg-forest text-white" },
  absent: { label: "Absent", code: "A", chip: "bg-destructive/10 text-destructive" },
  leave: { label: "Leave", code: "L", chip: "bg-secondary text-secondary-foreground" },
  holiday: { label: "Holiday", code: "H", chip: "border border-foreground/40 bg-background text-foreground" },
  off: { label: "Off", code: "O", chip: "bg-muted text-muted-foreground" },
};

export const STATUS_ORDER: DayStatus[] = ["present", "absent", "leave", "off", "holiday"];

export const UNMARKED_CHIP = "border border-dashed border-muted-foreground/50 text-muted-foreground";

/** Small status chip used in the calendar grid and the legend. */
export function StatusChip({
  status,
  className,
  children,
}: {
  status: DayStatus | null;
  className?: string;
  children?: React.ReactNode;
}) {
  const meta = status ? STATUS_META[status] : null;
  return (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] font-medium leading-none",
        meta ? meta.chip : UNMARKED_CHIP,
        className,
      )}
    >
      {children ?? meta?.label ?? "Unmarked"}
    </span>
  );
}

export function AttendanceLegend({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground", className)}>
      {STATUS_ORDER.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <StatusChip status={s}>{STATUS_META[s].code}</StatusChip>
          {STATUS_META[s].label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <StatusChip status={null}>-</StatusChip>
        Unmarked
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-foreground" aria-hidden />
        Manual override
      </li>
    </ul>
  );
}
