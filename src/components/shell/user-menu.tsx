"use client";

import Link from "next/link";
import { ChevronsUpDownIcon, KeyRoundIcon, LogOutIcon, UserIcon } from "lucide-react";
import { logout } from "@/lib/portal/actions/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

type Props = {
  email: string;
  /** Where "Change password" points; omit to hide the item. */
  passwordHref?: string;
  variant: "sidebar" | "header";
};

export function UserMenu({ email, passwordHref, variant }: Props) {
  const trigger =
    variant === "sidebar" ? (
      <SidebarMenuButton size="lg" tooltip={email}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground uppercase">
          {email.slice(0, 2)}
        </span>
        <span className="grid flex-1 text-left text-sm leading-tight">
          <span className="truncate font-medium break-all">{email}</span>
          <span className="truncate text-xs text-muted-foreground">Signed in</span>
        </span>
        <ChevronsUpDownIcon className="ml-auto size-4" />
      </SidebarMenuButton>
    ) : (
      <Button variant="ghost" size="icon" aria-label="Account menu">
        <UserIcon />
      </Button>
    );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent
        align={variant === "sidebar" ? "start" : "end"}
        side={variant === "sidebar" ? "top" : "bottom"}
        className="min-w-56"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="break-all">{email}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {passwordHref ? (
          <DropdownMenuItem render={<Link href={passwordHref} />}>
            <KeyRoundIcon />
            Change password
          </DropdownMenuItem>
        ) : null}
        <form action={logout}>
          <DropdownMenuItem render={<button type="submit" className="w-full" />} variant="destructive">
            <LogOutIcon />
            Sign out
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
