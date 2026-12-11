import { Skeleton } from "@/components/ui/skeleton";
import { TableSkeleton } from "@/components/portal";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-8 w-60" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-8 w-48" />
      </div>
      <TableSkeleton rows={8} cols={10} />
    </div>
  );
}
