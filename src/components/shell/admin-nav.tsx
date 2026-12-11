"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BanknoteIcon,
  BuildingIcon,
  CalendarCheckIcon,
  ClipboardCheckIcon,
  LayoutDashboardIcon,
  LinkIcon,
  SettingsIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/admin/clients", label: "Clients", icon: BuildingIcon },
  { href: "/admin/employees", label: "Employees", icon: UsersIcon },
  { href: "/admin/assignments", label: "Assignments", icon: LinkIcon },
  { href: "/admin/visits", label: "Visits", icon: ClipboardCheckIcon },
  { href: "/admin/attendance", label: "Attendance", icon: CalendarCheckIcon },
  { href: "/admin/finance", label: "Finance", icon: BanknoteIcon },
  { href: "/admin/settings", label: "Settings", icon: SettingsIcon },
];

export function AdminNav() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>
          {ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton
                  isActive={active}
                  tooltip={label}
                  render={<Link href={href} onClick={() => setOpenMobile(false)} />}
                >
                  <Icon />
                  <span>{label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
