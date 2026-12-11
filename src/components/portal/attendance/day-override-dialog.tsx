"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { FormDialog } from "@/components/portal/form-dialog";
import { useClearDay, useSetDay } from "@/hooks/portal/use-attendance";
import { formatDate } from "@/lib/portal/format";
import type { DayStatus } from "@/lib/portal/money";
import { STATUS_META, STATUS_ORDER, StatusChip } from "./attendance-status";

export interface OverrideTarget {
  employeeId: string;
  employeeName?: string;
  date: string;
  status: DayStatus | null;
  source: "auto" | "manual" | null;
  note: string | null;
  holiday?: string | null;
}

const ITEMS = STATUS_ORDER.map((s) => ({ value: s, label: STATUS_META[s].label }));

/** Mounts a fresh form per target (keyed), so initial values come from props with no effect. */
export function DayOverrideDialog({
  target,
  onClose,
}: {
  target: OverrideTarget | null;
  onClose: () => void;
}) {
  if (!target) return null;
  return <OverrideForm key={`${target.employeeId}:${target.date}`} target={target} onClose={onClose} />;
}

function OverrideForm({ target, onClose }: { target: OverrideTarget; onClose: () => void }) {
  const [status, setStatus] = React.useState<DayStatus>(target.status ?? "present");
  const [note, setNote] = React.useState(target.source === "manual" ? (target.note ?? "") : "");
  const [confirmClear, setConfirmClear] = React.useState(false);
  const setDay = useSetDay(target.employeeId);
  const clearDay = useClearDay(target.employeeId);
  const manual = target.source === "manual";

  async function save() {
    try {
      await setDay.mutateAsync({ date: target.date, status, note: note.trim() || undefined });
      onClose();
    } catch {
      /* toasted by useApiMutation */
    }
  }

  return (
    <>
      <FormDialog
        open
        onOpenChange={(o) => !o && onClose()}
        title={target.employeeName ? `${target.employeeName}: ${formatDate(target.date)}` : formatDate(target.date)}
        description="An override is kept when attendance is recomputed, until you clear it."
        size="sm"
        footer={
          <>
            {manual && (
              <Button
                type="button"
                variant="outline"
                className="sm:mr-auto"
                disabled={setDay.isPending}
                onClick={() => setConfirmClear(true)}
              >
                Clear override
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" disabled={setDay.isPending} onClick={() => void save()}>
              {setDay.isPending && <Spinner />}
              Save override
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            Current:
            <StatusChip status={target.status} />
            {target.source && <span>({target.source === "manual" ? "manual" : "automatic"})</span>}
            {target.holiday && <span>Public holiday: {target.holiday}</span>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="override-status">Status</Label>
            <Select items={ITEMS} value={status} onValueChange={(v) => v && setStatus(v as DayStatus)}>
              <SelectTrigger id="override-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ITEMS.map((i) => (
                  <SelectItem key={i.value} value={i.value}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="override-note">Note (optional)</Label>
            <Textarea
              id="override-note"
              value={note}
              maxLength={500}
              placeholder="Reason for the override"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
      </FormDialog>
      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear this override?"
        description="The day goes back to the automatic status derived from visits, Sundays and holidays."
        confirmLabel="Clear override"
        destructive
        onConfirm={async () => {
          await clearDay.mutateAsync({ date: target.date });
          onClose();
        }}
      />
    </>
  );
}
