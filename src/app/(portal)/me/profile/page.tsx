import { eq } from "drizzle-orm";
import Link from "next/link";
import { ChevronRightIcon, KeyRoundIcon, SmartphoneIcon } from "lucide-react";
import { getDb, schema } from "@/lib/portal/db";
import { requireUser } from "@/lib/portal/auth";
import { currentDeviceHash } from "@/lib/portal/check-guard";
import { initials } from "@/lib/portal/format";
import { SignOutButton } from "@/components/shell/sign-out-button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Profile" };

export default async function MeProfile() {
  const user = await requireUser("employee");
  const emp = user.employeeId
    ? await getDb()
        .select({
          id: schema.employees.id,
          fullName: schema.employees.fullName,
          designation: schema.employees.designation,
          photoKey: schema.employees.photoKey,
          updatedAt: schema.employees.updatedAt,
          deviceTokenHash: schema.employees.deviceTokenHash,
        })
        .from(schema.employees)
        .where(eq(schema.employees.id, user.employeeId))
        .get()
    : undefined;
  const bound = Boolean(emp?.deviceTokenHash);
  const matches = bound && (await currentDeviceHash()) === emp?.deviceTokenHash;
  const device = !bound
    ? { label: "Not registered", tone: "text-muted-foreground" }
    : matches
      ? { label: "Registered on this phone", tone: "text-amber" }
      : { label: "Registered on another phone", tone: "text-destructive" };
  const name = emp?.fullName ?? user.email;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
      <section className="flex flex-col items-center gap-3 rounded-2xl bg-card p-6 text-center ring-1 ring-foreground/10">
        {emp?.photoKey ? (
          // eslint-disable-next-line @next/next/no-img-element -- project rule: plain img, never next/image
          <img
            src={`/api/portal/files/employee-photo/${emp.id}?v=${emp.updatedAt}`}
            alt={`Photo of ${name}`}
            className="size-24 rounded-full bg-muted object-cover ring-4 ring-forest-light"
          />
        ) : (
          <div className="flex size-24 items-center justify-center rounded-full bg-forest-light text-3xl font-semibold text-forest">
            {initials(name)}
          </div>
        )}
        <div className="space-y-0.5">
          <p className="text-xl font-semibold">{name}</p>
          {emp?.designation ? <p className="text-sm text-muted-foreground">{emp.designation}</p> : null}
          <p className="text-sm break-all text-muted-foreground">{user.email}</p>
        </div>
      </section>

      <section className="divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
        <div className="flex min-h-14 items-center gap-3 px-4 py-3">
          <SmartphoneIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Device</p>
            <p className={cn("text-base font-medium", device.tone)}>{device.label}</p>
          </div>
        </div>
        <Link href="/me/password" className="flex min-h-14 items-center gap-3 px-4 py-3">
          <KeyRoundIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="flex-1 text-base font-medium">Change password</span>
          <ChevronRightIcon className="size-5 text-muted-foreground" aria-hidden />
        </Link>
      </section>

      <SignOutButton className="h-14 w-full rounded-xl text-base" />
      <p className="text-center text-xs text-muted-foreground">UPS Field · v1</p>
    </div>
  );
}
