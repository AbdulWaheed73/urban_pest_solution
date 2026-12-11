"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { DocumentItem, DocumentOwnerType } from "@/lib/portal/schemas/documents";
import { apiFetch, useApiMutation, useListQuery } from "./use-list-query";
import type { TableState } from "./table-state";

export function useDocuments(ownerType: DocumentOwnerType, ownerId: string, table: Pick<TableState, "page" | "pageSize" | "q" | "sort">) {
  return useListQuery<DocumentItem>({
    key: "documents",
    endpoint: "/api/portal/documents",
    params: {
      ownerType,
      ownerId,
      page: table.page,
      pageSize: table.pageSize,
      q: table.q,
      sort: table.sort,
    },
  });
}

function useInvalidateDocuments() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["documents"] });
}

/** XHR rather than fetch: fetch cannot report upload progress. */
export function uploadDocument(
  input: { ownerType: DocumentOwnerType; ownerId: string; file: File; title?: string },
  onProgress: (pct: number) => void,
): Promise<DocumentItem> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/portal/documents");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          return resolve(JSON.parse(xhr.responseText) as DocumentItem);
        } catch {
          return reject(new Error("Unexpected server response"));
        }
      }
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
    body.append("ownerType", input.ownerType);
    body.append("ownerId", input.ownerId);
    if (input.title) body.append("title", input.title);
    body.append("file", input.file);
    xhr.send(body);
  });
}

export function useUploadDocument(ownerType: DocumentOwnerType, ownerId: string) {
  const invalidate = useInvalidateDocuments();
  return useApiMutation<DocumentItem, { file: File; onProgress: (pct: number) => void }>({
    mutationFn: ({ file, onProgress }) => uploadDocument({ ownerType, ownerId, file }, onProgress),
    onSuccess: async () => {
      await invalidate();
    },
    // The panel reports per-file failures itself so a batch can continue.
    onError: () => undefined,
  });
}

export function useRenameDocument() {
  const invalidate = useInvalidateDocuments();
  return useApiMutation<DocumentItem, { id: string; title: string }>({
    mutationFn: ({ id, title }) =>
      apiFetch<DocumentItem>(`/api/portal/documents/${id}`, { method: "PATCH", body: JSON.stringify({ title }) }),
    onSuccess: async () => {
      toast.success("Document renamed");
      await invalidate();
    },
    onError: () => undefined,
  });
}

export function useDeleteDocument() {
  const invalidate = useInvalidateDocuments();
  return useApiMutation<unknown, string>({
    mutationFn: (id) => apiFetch(`/api/portal/documents/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Document deleted");
      await invalidate();
    },
  });
}
