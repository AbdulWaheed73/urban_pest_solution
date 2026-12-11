import Link from "next/link";
import { CheckCircle2Icon, ChevronRightIcon } from "lucide-react";
import { SectionCard } from "@/components/portal";
import { attentionItems } from "@/lib/portal/dashboard";
import type { DashboardAttention } from "@/lib/portal/data/dashboard";

export function AttentionList({ attention }: { attention: DashboardAttention }) {
  const items = attentionItems(attention);
  return (
    <SectionCard title="Attention" description={items.length === 0 ? undefined : "Things waiting on you"}>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2Icon className="size-4 text-forest" /> All clear. Nothing needs review.
        </p>
      ) : (
        <ul className="-my-1.5">
          {items.map((i) => (
            <li key={i.key}>
              <Link
                href={i.href}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-forest-light text-xs font-semibold tabular-nums text-forest">
                  {i.count}
                </span>
                <span className="min-w-0 flex-1 truncate">{i.label.replace(/^\d+ /, "")}</span>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
