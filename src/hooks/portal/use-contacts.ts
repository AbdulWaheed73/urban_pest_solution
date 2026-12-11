"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  ContactFormValues,
  ContactItem,
  LoginCredentials,
} from "@/lib/portal/schemas/contacts";
import { apiFetch, useApiMutation, type ApiError } from "./use-list-query";

const base = (clientId: string) => `/api/portal/clients/${clientId}/contacts`;

export function useContacts(clientId: string) {
  return useQuery<ContactItem[], ApiError>({
    queryKey: ["client-contacts", clientId],
    queryFn: async ({ signal }) => (await apiFetch<{ items: ContactItem[] }>(base(clientId), { signal })).items,
  });
}

function useInvalidateContacts(clientId: string) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["client-contacts", clientId] });
}

/** Create (no `contactId`) or PATCH. Errors are left to the caller so field errors can be mapped. */
export function useSaveContact(clientId: string, contactId?: string) {
  const invalidate = useInvalidateContacts(clientId);
  return useApiMutation<ContactItem, ContactFormValues>({
    mutationFn: (values) =>
      contactId
        ? apiFetch<ContactItem>(`${base(clientId)}/${contactId}`, { method: "PATCH", body: JSON.stringify(values) })
        : apiFetch<ContactItem>(base(clientId), { method: "POST", body: JSON.stringify(values) }),
    onSuccess: async () => {
      toast.success(contactId ? "Contact updated" : "Contact added");
      await invalidate();
    },
    onError: () => undefined,
  });
}

export function useMakePrimaryContact(clientId: string) {
  const invalidate = useInvalidateContacts(clientId);
  return useApiMutation<ContactItem, string>({
    mutationFn: (contactId) => apiFetch<ContactItem>(`${base(clientId)}/${contactId}/primary`, { method: "POST" }),
    onSuccess: async () => {
      toast.success("Primary contact updated");
      await invalidate();
    },
  });
}

export function useDeleteContact(clientId: string) {
  const invalidate = useInvalidateContacts(clientId);
  return useApiMutation<unknown, string>({
    mutationFn: (contactId) => apiFetch(`${base(clientId)}/${contactId}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Contact deleted");
      await invalidate();
    },
  });
}

/** Creates the login or resets its password; resolves with the one-time credentials. */
export function useCreateOrResetLogin(clientId: string) {
  const invalidate = useInvalidateContacts(clientId);
  return useApiMutation<LoginCredentials, string>({
    mutationFn: (contactId) =>
      apiFetch<LoginCredentials>(`${base(clientId)}/${contactId}/login`, { method: "POST" }),
    onSuccess: async () => {
      await invalidate();
    },
  });
}

export function useToggleLogin(clientId: string) {
  const invalidate = useInvalidateContacts(clientId);
  return useApiMutation<ContactItem, { contactId: string; active: boolean }>({
    mutationFn: ({ contactId, active }) =>
      apiFetch<ContactItem>(`${base(clientId)}/${contactId}/login/deactivate`, {
        method: "POST",
        body: JSON.stringify({ active }),
      }),
    onSuccess: async (_c, { active }) => {
      toast.success(active ? "Login enabled" : "Login disabled");
      await invalidate();
    },
  });
}
