"use client";

import * as React from "react";
import { ImageUpIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmployeeAvatar } from "@/components/portal/employees/employee-avatar";
import { useInvalidateEmployees } from "@/hooks/portal/use-employees";
import { apiFetch } from "@/hooks/portal/use-list-query";
import { PHOTO_MAX_BYTES, type EmployeeDetail } from "@/lib/portal/schemas/employees";

const ACCEPT = "image/png,image/jpeg,image/webp";

/** XHR rather than fetch: fetch cannot report upload progress. */
function uploadPhoto(id: string, file: File, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/portal/employees/${id}/photo`);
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

export function PhotoUploader({ employee }: { employee: EmployeeDetail }) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const invalidate = useInvalidateEmployees();
  const [progress, setProgress] = React.useState<number | null>(null);
  const [removing, setRemoving] = React.useState(false);
  const [preview, setPreview] = React.useState<string | null>(null);

  React.useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      toast.error("Photo must be a PNG, JPEG or WEBP image");
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      toast.error("Photo must be 2 MB or smaller");
      return;
    }
    setPreview(URL.createObjectURL(file));
    setProgress(0);
    try {
      await uploadPhoto(employee.id, file, setProgress);
      toast.success("Photo updated");
      await invalidate(employee.id);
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
      await apiFetch(`/api/portal/employees/${employee.id}/photo`, { method: "DELETE" });
      toast.success("Photo removed");
      await invalidate(employee.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove photo");
    } finally {
      setRemoving(false);
    }
  }

  const uploading = progress !== null;
  return (
    <div className="flex flex-col items-start gap-3">
      {preview ? (
        <img src={preview} alt="Selected photo preview" className="size-20 rounded-full object-cover ring-1 ring-foreground/10" />
      ) : (
        <EmployeeAvatar employee={employee} className="size-20 text-xl" />
      )}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        aria-label="Upload employee photo"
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
            {employee.photoKey ? "Replace" : "Upload photo"}
          </Button>
          {employee.photoKey && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="Remove photo"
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
