"use client";

import * as React from "react";
import { CheckIcon, MessageSquarePlusIcon, XIcon } from "lucide-react";
import { ConfirmDialog } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { useAddVisitNote, useReviewVisit } from "@/hooks/portal/use-visits";
import type { Verification } from "@/lib/portal/schema/visits";
import { ReviewDialog } from "./review-dialog";

export function VisitActions({
  visitId,
  verification,
  reviewNote,
}: {
  visitId: string;
  verification: Verification;
  reviewNote: string | null;
}) {
  const review = useReviewVisit(visitId);
  const addNote = useAddVisitNote(visitId);
  const [approveOpen, setApproveOpen] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [noteOpen, setNoteOpen] = React.useState(false);

  return (
    <>
      {verification !== "verified" && (
        <Button onClick={() => setApproveOpen(true)}>
          <CheckIcon data-icon="inline-start" />
          Approve
        </Button>
      )}
      {verification !== "rejected" && (
        <Button variant="destructive" onClick={() => setRejectOpen(true)}>
          <XIcon data-icon="inline-start" />
          Reject
        </Button>
      )}
      <Button variant="outline" onClick={() => setNoteOpen(true)}>
        <MessageSquarePlusIcon data-icon="inline-start" />
        {reviewNote ? "Edit note" : "Add note"}
      </Button>
      <ConfirmDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title="Approve this visit?"
        description="The visit will be marked verified and counted as attendance for the day."
        confirmLabel="Approve"
        onConfirm={async () => {
          await review.mutateAsync({ action: "approve" });
        }}
      />
      <ReviewDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        mode="reject"
        onSubmit={async (note) => {
          await review.mutateAsync({ action: "reject", note });
        }}
      />
      <ReviewDialog
        open={noteOpen}
        onOpenChange={setNoteOpen}
        mode="note"
        initialNote={reviewNote}
        onSubmit={async (note) => {
          await addNote.mutateAsync({ note });
        }}
      />
    </>
  );
}
