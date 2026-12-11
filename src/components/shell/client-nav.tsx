"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MenuIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ClientLogo } from "@/components/portal/client/client-logo";
import { UserMenu } from "@/components/shell/user-menu";

const LINKS = [
  { href: "/client", label: "Dashboard" },
  { href: "/client/sites", label: "Sites" },
  { href: "/client/visits", label: "Visits" },
  { href: "/client/photos", label: "Photos" },
  { href: "/client/staff", label: "Staff" },
  { href: "/client/documents", label: "Documents" },
  { href: "/client/payments", label: "Payments" },
];

function isActive(pathname: string, href: string) {
  return href === "/client" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

type Props = {
  email: string;
  client: { id: string; name: string; hasLogo: boolean } | null;
};

export function ClientNav({ email, client }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const name = client?.name ?? "Urban Pest Solution";

  const brand = (
    <>
      {client ? (
        <ClientLogo clientId={client.id} name={client.name} hasLogo={client.hasLogo} className="size-9 rounded-lg text-xs" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- project rule: plain img
        <img src="/icon.png" alt="" width={36} height={36} className="size-9 rounded-lg" />
      )}
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="max-w-40 truncate text-sm font-semibold sm:max-w-56">{name}</span>
        <span className="hidden text-[11px] text-muted-foreground sm:block">Client portal</span>
      </span>
    </>
  );

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 md:px-6">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" />}
          >
            <MenuIcon />
          </SheetTrigger>
          <SheetContent side="left">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-3">{brand}</SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col gap-1 px-4" aria-label="Client navigation">
              {LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(pathname, l.href) ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium",
                    isActive(pathname, l.href) ? "bg-forest-light text-forest" : "text-foreground hover:bg-muted",
                  )}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <Separator className="my-4" />
            <p className="px-6 text-xs text-muted-foreground">Urban Pest Solution &middot; Client portal</p>
          </SheetContent>
        </Sheet>

        <Link href="/client" className="flex min-w-0 items-center gap-3">
          {brand}
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Client navigation">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(pathname, l.href) ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                isActive(pathname, l.href)
                  ? "bg-forest-light text-forest"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto">
          <UserMenu variant="header" email={email} />
        </div>
      </div>
    </header>
  );
}
