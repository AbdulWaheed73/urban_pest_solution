"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2Icon, FlagIcon, RadioIcon } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog, FormDialog, SectionCard } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useConfirmVisit } from "@/hooks/portal/use-client-visits";
import type { ClientVisitDetail } from "@/lib/portal/data/client-visits";
import { formatDateTime } from "@/lib/portal/format";
import { NOTE_MAX } from "@/lib/portal/schemas/client-visits";

export function ConfirmationCard({ visit }: { visit: Pick<ClientVisitDetail, "id" | "isOpen" | "confirmation" | "confirmations"> }) {
  const router = useRouter();
  const mutation = useConfirmVisit(visit.id);
  const [choosing, setChoosing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [note, setNote] = useState("");

  if (visit.isOpen) {
    return (
      <SectionCard title="Your confirmation">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <RadioIcon className="size-4 text-forest" aria-hidden />
          Technician is still on site. You can respond once the visit ends.
        </p>
      </SectionCard>
    );
  }

  const latest = visit.confirmations[0];
  const answered = visit.confirmation !== "none" && !!latest && !choosing;

  async function send(action: "confirm" | "dispute", text?: string) {
    await mutation.mutateAsync({ action, note: text });
    toast.success(action === "confirm" ? "Thank you, visit confirmed." : "Thank you, we have received your message.");
    setChoosing(false);
    setNote("");
    router.refresh();
  }

  const trimmed = note.trim();

  return (
    <SectionCard title="Your confirmation" description="Was this visit completed as expected?">
      {answered ? (
        <div className="space-y-2">
          <p className="flex items-start gap-2 text-sm">
            {visit.confirmation === "confirmed" ? (
              <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-forest" aria-hidden />
            ) : (
              <FlagIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
            )}
            <span>
              {visit.confirmation === "confirmed" ? "You confirmed this visit" : "You raised a concern about this visit"} on{" "}
              {formatDateTime(latest.createdAt)}.{" "}
              <button type="button" onClick={() => setChoosing(true)} className="text-sm font-medium text-forest underline-offset-4 hover:underline">
                Change
              </button>
            </span>
          </p>
          {visit.confirmation === "disputed" && latest.note && (
            <blockquote className="rounded-lg border-l-4 border-destructive/40 bg-muted/60 p-3 text-sm whitespace-pre-wrap">
              {latest.note}
            </blockquote>
          )}
          {visit.confirmation === "disputed" && (
            <p className="text-xs text-muted-foreground">Our team has been notified and will look into it.</p>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button size="lg" className="h-12 text-base" onClick={() => setConfirmOpen(true)}>
            <CheckCircle2Icon /> Confirm this visit
          </Button>
          <Button size="lg" variant="outline" className="h-12 text-base" onClick={() => setDisputeOpen(true)}>
            <FlagIcon /> Something&apos;s wrong
          </Button>
          {choosing && (
            <Button variant="ghost" className="sm:col-span-2" onClick={() => setChoosing(false)}>
              Keep my current answer
            </Button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm this visit?"
        description="This tells us the technician visited and the work was done as expected."
        confirmLabel="Yes, confirm"
        onConfirm={() => send("confirm")}
      />
      <FormDialog
        open={disputeOpen}
        onOpenChange={setDisputeOpen}
        title="Tell us what is wrong"
        description="Your message goes straight to our team."
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => setDisputeOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={mutation.isPending || trimmed.length === 0}
              onClick={async () => {
                try {
                  await send("dispute", trimmed);
                  setDisputeOpen(false);
                } catch {
                  /* useApiMutation already toasted */
                }
              }}
            >
              {mutation.isPending && <Spinner />}
              Send
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <Label htmlFor="dispute-note">What happened?</Label>
          <Textarea
            id="dispute-note"
            value={note}
            maxLength={NOTE_MAX}
            rows={5}
            placeholder="For example: the technician did not visit, or the work was not finished."
            onChange={(e) => setNote(e.target.value)}
          />
          <p className="text-right text-xs text-muted-foreground">
            {note.length}/{NOTE_MAX}
          </p>
        </div>
      </FormDialog>
    </SectionCard>
  );
}
