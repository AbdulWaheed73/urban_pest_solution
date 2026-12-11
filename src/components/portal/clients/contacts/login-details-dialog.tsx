"use client";

import { CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { LoginCredentials } from "@/lib/portal/schemas/contacts";

export function LoginDetailsDialog({
  credentials,
  onClose,
}: {
  credentials: LoginCredentials | null;
  onClose: () => void;
}) {
  async function copy() {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(`Email: ${credentials.email}\nPassword: ${credentials.tempPassword}`);
      toast.success("Login details copied");
    } catch {
      toast.error("Could not copy. Select the text and copy it manually.");
    }
  }

  return (
    <Dialog open={credentials !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Login details</DialogTitle>
          <DialogDescription>Shown once. Share it securely.</DialogDescription>
        </DialogHeader>
        {credentials && (
          <dl className="space-y-3 rounded-lg border bg-muted/40 p-4 text-sm">
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">Email</dt>
              <dd className="font-medium break-all">{credentials.email}</dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">Temporary password</dt>
              <dd>
                <code className="font-mono text-base font-semibold tracking-wide select-all">
                  {credentials.tempPassword}
                </code>
              </dd>
            </div>
          </dl>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={copy}>
            <CopyIcon data-icon="inline-start" />
            Copy
          </Button>
          <Button type="button" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
