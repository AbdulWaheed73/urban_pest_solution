import { z } from "zod";

export const reviewSchema = z
  .object({
    action: z.enum(["approve", "reject"]),
    note: z.string().trim().max(1000).optional(),
  })
  .refine((v) => v.action !== "reject" || !!v.note, { message: "A note is required when rejecting", path: ["note"] });

export const visitNoteSchema = z.object({ note: z.string().trim().min(1, "Write a note").max(1000) });

export type ReviewValues = z.infer<typeof reviewSchema>;
