import Link from "next/link";
import { ChevronLeftIcon } from "lucide-react";
import { requireUser } from "@/lib/portal/auth";
import { ChangePasswordForm } from "@/components/shell/change-password-form";

export const metadata = { title: "Change password" };

export default async function MePassword() {
  await requireUser("employee");
  return (
    <div className="space-y-5">
      <Link href="/me/profile" className="-ml-2 flex h-11 w-fit items-center gap-1 px-2 text-sm font-medium text-forest">
        <ChevronLeftIcon className="size-5" aria-hidden />
        Profile
      </Link>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Change password</h1>
        <p className="text-sm text-muted-foreground">Signs you out of every other device.</p>
      </div>
      <ChangePasswordForm />
    </div>
  );
}
