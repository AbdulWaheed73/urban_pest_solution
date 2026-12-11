import { Skeleton } from "@/components/ui/skeleton";

export default function VisitsLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex gap-2">
        <Skeleton className="h-9 w-52 rounded-lg" />
        <Skeleton className="h-9 w-44 rounded-lg" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[88px] rounded-xl" />
        ))}
      </div>
    </div>
  );
}
