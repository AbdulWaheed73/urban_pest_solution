import { z } from "zod";

export const SITE_RADIUS_OPTIONS = [30, 50, 75, 100, 150, 200] as const;

const radiusSchema = z
  .number("Radius is required")
  .int("Radius must be a whole number")
  .min(20, "Radius must be at least 20 m")
  .max(500, "Radius must be at most 500 m");

const siteBase = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120, "Name is too long"),
  address: z.string().trim().min(3, "Address must be at least 3 characters").max(300, "Address is too long"),
  lat: z
    .number("Latitude is required")
    .min(-90, "Latitude must be between -90 and 90")
    .max(90, "Latitude must be between -90 and 90"),
  lng: z
    .number("Longitude is required")
    .min(-180, "Longitude must be between -180 and 180")
    .max(180, "Longitude must be between -180 and 180"),
  radiusM: radiusSchema,
});

export const siteSchema = siteBase.extend({ radiusM: radiusSchema.default(50) });

/** PATCH body. Built from the default-free base so an omitted radius is not reset to 50. */
export const siteUpdateSchema = siteBase.partial();

export const siteStatusBodySchema = z.object({ isActive: z.boolean() });

export type SiteFormInput = z.input<typeof siteSchema>;
export type SiteFormValues = z.output<typeof siteSchema>;

/** Shape returned by every site endpoint. Never includes the QR secret. */
export interface SiteDetail {
  id: string;
  clientId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  radiusM: number;
  qrVersion: number;
  isActive: boolean;
  createdAt: number;
}

export interface SiteListItem extends SiteDetail {
  assignmentsCount: number;
}
