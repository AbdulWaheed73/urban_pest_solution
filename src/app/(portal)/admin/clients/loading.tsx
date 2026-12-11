import { Skeleton } from "@/components/ui/skeleton";
import { TableSkeleton } from "@/components/portal";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-8 w-full sm:w-72" />
      <TableSkeleton rows={8} cols={6} />
    </div>
  );
}
