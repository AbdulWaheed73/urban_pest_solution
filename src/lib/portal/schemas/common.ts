import { z } from "zod";

export const idSchema = z.string().uuid();

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const pkrSchema = z.number().int().min(0);

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[\d\s+-]+$/, "Phone may only contain digits, spaces, + and -")
  .refine((v) => {
    const digits = v.replace(/\D/g, "").length;
    return digits >= 7 && digits <= 15;
  }, "Phone must have 7 to 15 digits");

export const emailSchema = z.string().trim().toLowerCase().email();

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().default(""),
});
