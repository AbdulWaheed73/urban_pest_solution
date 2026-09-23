import { MetadataRoute } from "next";
import { pestLibrary } from "@/data/pest-library";
import { trainingSessions } from "@/data/academy";
import { getAllPostMeta } from "@/lib/blog";
import { SHOP_ENABLED } from "@/lib/features";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://urbanpestsolution.com";
  const now = new Date();
  const posts = getAllPostMeta();

  return [
    { url: baseUrl, lastModified: now, changeFrequency: "monthly", priority: 1 },
    { url: `${baseUrl}/services`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/commercial`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/residential`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/library`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    ...pestLibrary.map((pest) => ({
      url: `${baseUrl}/library/${pest.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${baseUrl}/academy`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    ...trainingSessions.map((s) => ({
      url: `${baseUrl}/academy/${s.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${baseUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    ...posts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      // Real per-post dates, so re-crawls track actual edits rather than
      // every URL claiming it changed on the last deploy.
      lastModified: new Date(post.reviewedOn),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...(SHOP_ENABLED
      ? [{ url: `${baseUrl}/shop`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.7 }]
      : []),
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: "yearly", priority: 0.6 },
    { url: `${baseUrl}/privacy-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}
