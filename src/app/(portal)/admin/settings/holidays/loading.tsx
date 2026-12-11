import { Skeleton } from "@/components/ui/skeleton";
import { TableSkeleton } from "@/components/portal";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-8 w-52" />
      </div>
      <TableSkeleton rows={6} cols={4} />
    </div>
  );
}
