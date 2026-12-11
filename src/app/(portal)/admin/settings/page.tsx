import { requireUser } from "@/lib/portal/auth";
import { ChangePasswordForm } from "@/components/shell/change-password-form";
import Link from "next/link";
import { SectionCard } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Settings" };

export default async function AdminSettings() {
  await requireUser("admin");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <SectionCard
        title="Public holidays"
        description="Paid days off that override visits when attendance is derived."
        actions={
          <Button variant="outline" render={<Link href="/admin/settings/holidays" />}>
            Manage holidays
          </Button>
        }
      >
        <p className="text-sm text-muted-foreground">Sundays are always a paid day off and need no entry here.</p>
      </SectionCard>
      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>Signs you out of every other device.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </div>
  );
}
