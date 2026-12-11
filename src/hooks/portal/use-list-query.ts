"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  type UseMutationOptions,
} from "@tanstack/react-query";
import { toast } from "sonner";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function toApiError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as {
      error?: { code?: string; message?: string; fields?: Record<string, string[]> };
    };
    if (body?.error) {
      return new ApiError(
        res.status,
        body.error.code ?? "unknown_error",
        body.error.message ?? "Request failed",
        body.error.fields,
      );
    }
  } catch {
    /* non-JSON body */
  }
  return new ApiError(res.status, "http_error", `Request failed (${res.status})`);
}

/** JSON fetch helper: same-origin credentials, typed ApiError on non-2xx. */
export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && typeof init.body === "string" && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const res = await fetch(input, { credentials: "same-origin", ...init, headers });
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface ListResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type ListQueryParams = {
  page: number;
  pageSize: number;
  q?: string;
  sort?: string | null;
} & Record<string, string | number | boolean | null | undefined>;

export function buildListQuery(params: ListQueryParams): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  return sp.toString();
}

export function useListQuery<T>({
  key,
  endpoint,
  params,
  enabled = true,
}: {
  key: string;
  endpoint: string;
  params: ListQueryParams;
  enabled?: boolean;
}) {
  return useQuery<ListResult<T>, ApiError>({
    queryKey: [key, params],
    queryFn: ({ signal }) =>
      apiFetch<ListResult<T>>(`${endpoint}?${buildListQuery(params)}`, { signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Thin useMutation wrapper: toasts error.message on failure unless onError is supplied. */
export function useApiMutation<TData = unknown, TVariables = void>(
  options: UseMutationOptions<TData, Error, TVariables>,
) {
  return useMutation<TData, Error, TVariables>({
    onError: (error) => {
      toast.error(error.message);
    },
    ...options,
  });
}
