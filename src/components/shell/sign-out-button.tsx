import { LogOutIcon } from "lucide-react";
import { logout } from "@/lib/portal/actions/auth";
import { Button } from "@/components/ui/button";

export function SignOutButton({
  variant = "outline",
  className,
}: {
  variant?: "outline" | "ghost" | "secondary";
  className?: string;
}) {
  return (
    <form action={logout}>
      <Button type="submit" variant={variant} className={className}>
        <LogOutIcon data-icon="inline-start" />
        Sign out
      </Button>
    </form>
  );
}
