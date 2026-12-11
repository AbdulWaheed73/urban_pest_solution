import { z } from "zod";
import { emailSchema, phoneSchema } from "./common";

export const CLIENT_STATUS_VALUES = ["active", "inactive"] as const;
export const clientStatusSchema = z.enum(CLIENT_STATUS_VALUES);
export type ClientStatus = z.infer<typeof clientStatusSchema>;

/** Form inputs send "" for an empty optional field: store that as null (clears the column on PATCH). */
function blankToNull<S extends z.ZodType<string, string>>(schema: S) {
  // Accepts "" (raw form input) and null (zod-transformed form output sent back on PATCH).
  return z
    .union([z.string(), z.null()])
    .transform((v) => (v ?? "").trim())
    .pipe(z.union([z.literal(""), schema]))
    .transform((v) => (v === "" ? null : v))
    .optional();
}

export const clientSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120, "Name is too long"),
  legalName: blankToNull(z.string().max(160, "Legal name is too long")),
  address: z.string().trim().min(3, "Address must be at least 3 characters").max(300, "Address is too long"),
  city: z.string().trim().min(2, "City must be at least 2 characters").max(80, "City is too long"),
  phone: blankToNull(phoneSchema),
  email: blankToNull(emailSchema),
  notes: blankToNull(z.string().max(2000, "Notes must be 2000 characters or fewer")),
});

export const clientUpdateSchema = clientSchema.partial();

export const clientStatusBodySchema = z.object({ status: clientStatusSchema });

export type ClientFormInput = z.input<typeof clientSchema>;
export type ClientFormValues = z.output<typeof clientSchema>;

export const CLIENT_STATUS_FILTERS = ["all", "active", "inactive"] as const;
export type ClientStatusFilter = (typeof CLIENT_STATUS_FILTERS)[number];

export const CLIENT_LIST_SORT_KEYS = ["name", "city", "createdAt", "status"] as const;

/** Row shape of `GET /api/portal/clients`. */
export interface ClientListItem {
  id: string;
  name: string;
  legalName: string | null;
  city: string;
  phone: string | null;
  email: string | null;
  status: ClientStatus;
  logoKey: string | null;
  createdAt: number;
  updatedAt: number;
  sitesCount: number;
}

/** Shape of `GET /api/portal/clients/:id`. */
export interface ClientDetail {
  id: string;
  name: string;
  legalName: string | null;
  address: string;
  city: string;
  phone: string | null;
  email: string | null;
  logoKey: string | null;
  notes: string | null;
  status: ClientStatus;
  createdAt: number;
  updatedAt: number;
}

export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

/** URL of the logo stream; `v` busts the private 1h cache after a replace. */
export function clientLogoUrl(client: { id: string; logoKey: string | null; updatedAt: number }): string | undefined {
  return client.logoKey ? `/api/portal/files/logo/${client.id}?v=${client.updatedAt}` : undefined;
}
