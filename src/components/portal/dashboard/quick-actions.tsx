import Link from "next/link";
import { BuildingIcon, ClipboardCheckIcon, LinkIcon, UserPlusIcon, WalletIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

const ACTIONS = [
  { label: "New client", href: "/admin/clients", icon: <BuildingIcon /> },
  { label: "New employee", href: "/admin/employees", icon: <UserPlusIcon /> },
  { label: "Assign", href: "/admin/assignments", icon: <LinkIcon /> },
  { label: "Review visits", href: "/admin/visits?verification=flagged", icon: <ClipboardCheckIcon /> },
  { label: "Payroll", href: "/admin/finance?tab=payroll", icon: <WalletIcon /> },
];

export function QuickActions() {
  return (
    <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
      {ACTIONS.map((a) => (
        <Link key={a.label} href={a.href} className={buttonVariants({ variant: "outline", size: "lg" })}>
          {a.icon}
          {a.label}
        </Link>
      ))}
    </nav>
  );
}
