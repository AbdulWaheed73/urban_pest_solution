"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog } from "@/components/portal";

export interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "reject" | "note";
  initialNote?: string | null;
  onSubmit: (note: string) => Promise<void>;
}

const COPY = {
  reject: {
    title: "Reject this visit",
    description: "The visit will count as rejected and attendance for the day is recalculated. A reason is required.",
    label: "Reason for rejecting",
    submit: "Reject visit",
  },
  note: {
    title: "Add a note",
    description: "Saved on the visit. The verification result does not change.",
    label: "Note",
    submit: "Save note",
  },
} as const;

/** Mounted only while open, so the form state resets on every open without an effect. */
export function ReviewDialog(props: ReviewDialogProps) {
  return props.open ? <ReviewDialogBody {...props} /> : null;
}

function ReviewDialogBody({ open, onOpenChange, mode, initialNote, onSubmit }: ReviewDialogProps) {
  const copy = COPY[mode];
  const [note, setNote] = React.useState(mode === "note" ? (initialNote ?? "") : "");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit() {
    const trimmed = note.trim();
    if (!trimmed) {
      setError(mode === "reject" ? "Enter a reason to reject." : "Write a note first.");
      return;
    }
    setPending(true);
    try {
      await onSubmit(trimmed);
      onOpenChange(false);
    } catch {
      // The mutation toasts the error; keep the dialog open for retry.
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (pending ? undefined : onOpenChange(next))}
      title={copy.title}
      description={copy.description}
      size="sm"
      footer={
        <>
          <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" variant={mode === "reject" ? "destructive" : "default"} disabled={pending} onClick={() => void submit()}>
            {pending && <Spinner />}
            {copy.submit}
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        <Label htmlFor="visit-review-note">{copy.label}</Label>
        <Textarea
          id="visit-review-note"
          rows={4}
          maxLength={1000}
          value={note}
          aria-invalid={!!error}
          onChange={(e) => {
            setNote(e.target.value);
            setError(null);
          }}
        />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </FormDialog>
  );
}
