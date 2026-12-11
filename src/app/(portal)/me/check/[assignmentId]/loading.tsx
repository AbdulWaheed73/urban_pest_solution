import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-11 w-32" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}
