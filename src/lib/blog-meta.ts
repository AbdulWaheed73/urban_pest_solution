import type { BlogCategory } from "@/types";

/**
 * Pure blog metadata — deliberately free of any `node:fs` import so client
 * components can use it. `@/lib/blog` reads the filesystem and is server-only;
 * importing category helpers from there would drag fs into the client bundle
 * and fail the Turbopack build.
 */
export const blogCategories: { key: BlogCategory; label: string }[] = [
  { key: "prevention", label: "Prevention" },
  { key: "identification", label: "Identification" },
  { key: "treatment", label: "Treatment" },
  { key: "commercial", label: "Commercial" },
  { key: "seasonal", label: "Seasonal" },
  { key: "safety", label: "Safety" },
];

export function categoryLabel(key: BlogCategory): string {
  return blogCategories.find((c) => c.key === key)?.label ?? key;
}
