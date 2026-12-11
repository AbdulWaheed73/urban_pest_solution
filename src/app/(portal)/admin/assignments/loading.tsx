import { Skeleton } from "@/components/ui/skeleton";
import { StatCard, TableSkeleton } from "@/components/portal";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-48 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Active today" value="" loading />
        <StatCard label="Upcoming" value="" loading />
        <StatCard label="Unassigned today" value="" loading />
      </div>
      <Skeleton className="h-8 w-full sm:w-72" />
      <TableSkeleton rows={8} cols={7} />
    </div>
  );
}
