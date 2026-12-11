import { z } from "zod";

export const NOTE_MAX = 500;

/** Dispute needs a note; confirm ignores it. */
export const confirmVisitSchema = z
  .object({
    action: z.enum(["confirm", "dispute"]),
    note: z.string().trim().max(NOTE_MAX, `Keep it under ${NOTE_MAX} characters`).optional(),
  })
  .refine((v) => v.action !== "dispute" || !!v.note, {
    path: ["note"],
    message: "Please tell us what looks wrong",
  });
export type ConfirmVisitInput = z.infer<typeof confirmVisitSchema>;
