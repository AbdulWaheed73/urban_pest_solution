"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheckIcon, HistoryIcon, UserIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/me", label: "Today", icon: CalendarCheckIcon },
  { href: "/me/history", label: "History", icon: HistoryIcon },
  { href: "/me/profile", label: "Profile", icon: UserIcon },
];

export function MeNav() {
  const pathname = usePathname();
  // The check-in wizard needs the full screen.
  if (pathname.startsWith("/me/check")) return null;
  return (
    <nav
      aria-label="Employee navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/me" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors",
                  active ? "text-forest" : "text-muted-foreground",
                )}
              >
                {active ? <span className="absolute top-0 h-0.5 w-10 rounded-full bg-forest" aria-hidden /> : null}
                <Icon className="size-6" strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
