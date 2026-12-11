import * as React from "react";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  trend?: { value: number; label: string };
  loading?: boolean;
}

export function StatCard({ label, value, hint, icon, trend, loading }: StatCardProps) {
  return (
    <Card className="p-4 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {icon && (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-forest-light text-forest [&_svg]:size-4">
            {icon}
          </span>
        )}
      </div>
      {loading ? (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-4 w-32" />
        </div>
      ) : (
        <div className="space-y-1">
          <p className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">{value}</p>
          {trend && (
            <p
              className={cn(
                "flex items-center gap-1 text-xs font-medium",
                trend.value >= 0 ? "text-amber" : "text-destructive",
              )}
            >
              {trend.value >= 0 ? <TrendingUpIcon className="size-3.5" /> : <TrendingDownIcon className="size-3.5" />}
              {trend.value >= 0 ? "+" : ""}
              {trend.value}% <span className="font-normal text-muted-foreground">{trend.label}</span>
            </p>
          )}
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
      )}
    </Card>
  );
}
