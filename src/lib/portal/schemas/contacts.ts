import { z } from "zod";
import { emailSchema, phoneSchema } from "./common";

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

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80, "Name is too long"),
  role: blankToNull(z.string().max(60, "Role is too long")),
  phone: blankToNull(phoneSchema),
  email: blankToNull(emailSchema),
  isPrimary: z.boolean().default(false),
});

// No default on update: an omitted isPrimary must leave the flag untouched.
export const contactUpdateSchema = contactSchema.partial().extend({ isPrimary: z.boolean().optional() });

export const loginToggleSchema = z.object({ active: z.boolean() });

export type ContactFormInput = z.input<typeof contactSchema>;
export type ContactFormValues = z.output<typeof contactSchema>;

export type ContactLoginStatus = "none" | "active" | "disabled";

/** Row shape of `GET /api/portal/clients/:id/contacts`. */
export interface ContactItem {
  id: string;
  clientId: string;
  name: string;
  role: string | null;
  phone: string | null;
  email: string | null;
  isPrimary: boolean;
  userId: string | null;
  login: ContactLoginStatus;
  createdAt: number;
}

/** Returned once by create / reset login. */
export interface LoginCredentials {
  email: string;
  tempPassword: string;
}
