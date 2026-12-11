"use client";

import * as React from "react";
import { FileUpIcon, XCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useUploadDocument } from "@/hooks/portal/use-documents";
import { DOCUMENT_MAX_BYTES, type DocumentOwnerType } from "@/lib/portal/schemas/documents";
import { cn } from "@/lib/utils";

const ACCEPT =
  ".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,application/pdf,image/png,image/jpeg,image/webp,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

interface QueueItem {
  key: number;
  name: string;
  progress: number;
  status: "uploading" | "failed";
  error?: string;
}

/** Drag-and-drop zone + picker. Files in a batch upload one after another. */
export function DocumentUploader({ ownerType, ownerId }: { ownerType: DocumentOwnerType; ownerId: string }) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const upload = useUploadDocument(ownerType, ownerId);
  const [dragging, setDragging] = React.useState(false);
  const [items, setItems] = React.useState<QueueItem[]>([]);
  const counter = React.useRef(0);
  const busy = React.useRef(false);

  const patch = (key: number, p: Partial<QueueItem>) =>
    setItems((cur) => cur.map((i) => (i.key === key ? { ...i, ...p } : i)));
  const drop = (key: number) => setItems((cur) => cur.filter((i) => i.key !== key));

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list);
    if (files.length === 0 || busy.current) return;
    busy.current = true;
    try {
      for (const file of files) {
        const key = ++counter.current;
        if (file.size > DOCUMENT_MAX_BYTES) {
          setItems((cur) => [
            ...cur,
            { key, name: file.name, progress: 0, status: "failed", error: "Larger than 10 MB" },
          ]);
          continue;
        }
        setItems((cur) => [...cur, { key, name: file.name, progress: 0, status: "uploading" }]);
        try {
          await upload.mutateAsync({ file, onProgress: (pct) => patch(key, { progress: pct }) });
          drop(key);
          toast.success(`Uploaded ${file.name}`);
        } catch (err) {
          patch(key, { status: "failed", error: err instanceof Error ? err.message : "Upload failed" });
        }
      }
    } finally {
      busy.current = false;
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors",
          dragging ? "border-primary bg-primary/5" : "border-border bg-muted/30",
        )}
      >
        <FileUpIcon className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium">Drag and drop files here</p>
        <p className="text-xs text-muted-foreground">PDF, PNG, JPEG, WEBP, Word or Excel. Up to 10 MB each.</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          aria-label="Choose documents to upload"
          onChange={(e) => e.target.files && void handleFiles(e.target.files)}
        />
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
          Choose file
        </Button>
      </div>
      {items.length > 0 && (
        <ul className="space-y-2" aria-live="polite">
          {items.map((i) => (
            <li key={i.key} className="rounded-lg border p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate font-medium">{i.name}</span>
                {i.status === "failed" ? (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Dismiss ${i.name}`}
                    onClick={() => drop(i.key)}
                  >
                    <XCircleIcon />
                  </Button>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">{i.progress}%</span>
                )}
              </div>
              {i.status === "failed" ? (
                <p className="mt-1 text-xs text-destructive">{i.error}</p>
              ) : (
                <Progress value={i.progress} aria-label={`Uploading ${i.name}`} className="mt-2" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
