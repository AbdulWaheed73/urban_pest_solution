import Link from "next/link";
import { ArrowRightIcon, BuildingIcon, LinkIcon, MapPinIcon, UserPlusIcon } from "lucide-react";
import { SectionCard } from "@/components/portal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEPS = [
  { icon: <BuildingIcon />, title: "Add a client", body: "Create the company you service.", href: "/admin/clients", cta: "Clients" },
  { icon: <MapPinIcon />, title: "Add a site and print its sticker", body: "Each site gets a QR sticker staff scan.", href: "/admin/clients", cta: "Open a client" },
  { icon: <UserPlusIcon />, title: "Add an employee and a login", body: "Technicians sign in on their phone.", href: "/admin/employees", cta: "Employees" },
  { icon: <LinkIcon />, title: "Assign them to a site", body: "Assignments decide who is expected where.", href: "/admin/assignments", cta: "Assignments" },
];

export function GetStarted() {
  return (
    <SectionCard title="Get started" description="Four steps and your dashboard comes alive.">
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-forest-light text-forest [&_svg]:size-4">{s.icon}</span>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">Step {i + 1}</span>
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-sm font-medium">{s.title}</p>
              <p className="text-xs text-muted-foreground">{s.body}</p>
            </div>
            <Link href={s.href} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-fit")}>
              {s.cta} <ArrowRightIcon data-icon="inline-end" />
            </Link>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}
