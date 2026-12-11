"use client";

import * as React from "react";
import { ImageUpIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ClientAvatar } from "@/components/portal/clients/client-avatar";
import { useInvalidateClients } from "@/hooks/portal/use-clients";
import { apiFetch } from "@/hooks/portal/use-list-query";
import { LOGO_MAX_BYTES, type ClientDetail } from "@/lib/portal/schemas/clients";

const ACCEPT = "image/png,image/jpeg,image/webp";

/** XHR rather than fetch: fetch cannot report upload progress. */
function uploadLogo(id: string, file: File, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/portal/clients/${id}/logo`);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = `Upload failed (${xhr.status})`;
      try {
        message = (JSON.parse(xhr.responseText) as { error?: { message?: string } }).error?.message ?? message;
      } catch {
        /* non-JSON */
      }
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading"));
    const body = new FormData();
    body.append("file", file);
    xhr.send(body);
  });
}

export function LogoUploader({ client }: { client: ClientDetail }) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const invalidate = useInvalidateClients();
  const [progress, setProgress] = React.useState<number | null>(null);
  const [removing, setRemoving] = React.useState(false);
  const [preview, setPreview] = React.useState<string | null>(null);

  React.useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      toast.error("Logo must be a PNG, JPEG or WEBP image");
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      toast.error("Logo must be 2 MB or smaller");
      return;
    }
    setPreview(URL.createObjectURL(file));
    setProgress(0);
    try {
      await uploadLogo(client.id, file, setProgress);
      toast.success("Logo updated");
      await invalidate(client.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setProgress(null);
      setPreview(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onRemove() {
    setRemoving(true);
    try {
      await apiFetch(`/api/portal/clients/${client.id}/logo`, { method: "DELETE" });
      toast.success("Logo removed");
      await invalidate(client.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove logo");
    } finally {
      setRemoving(false);
    }
  }

  const uploading = progress !== null;
  return (
    <div className="flex flex-col items-start gap-3">
      {preview ? (
        <img src={preview} alt="Selected logo preview" className="size-20 rounded-xl object-contain ring-1 ring-foreground/10" />
      ) : (
        <ClientAvatar client={client} className="size-20 rounded-xl text-xl" />
      )}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        aria-label="Upload client logo"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      {uploading ? (
        <div className="w-40 space-y-1" role="status" aria-live="polite">
          <Progress value={progress} aria-label="Upload progress" />
          <p className="text-xs text-muted-foreground">Uploading {progress}%</p>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
            <ImageUpIcon data-icon="inline-start" />
            {client.logoKey ? "Replace" : "Upload logo"}
          </Button>
          {client.logoKey && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="Remove logo"
              disabled={removing}
              onClick={onRemove}
            >
              <Trash2Icon />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
