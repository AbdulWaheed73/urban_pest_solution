import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { BlogCategory, BlogPost, BlogPostMeta } from "@/types";
import { blogCategories } from "@/lib/blog-meta";

// Server-only: this module reads the filesystem. Client components must import
// category helpers from "@/lib/blog-meta" instead.
const BLOG_DIR = path.join(process.cwd(), "content", "blog");

export { blogCategories, categoryLabel } from "@/lib/blog-meta";

function readingMinutes(body: string): number {
  return Math.max(1, Math.round(body.trim().split(/\s+/).length / 200));
}

/**
 * A post is only valid if it carries a human review sign-off. The pipeline
 * writes drafts without one; approving a draft is what stamps it. Throwing
 * here means an unreviewed draft can never reach the site by accident — a
 * stray file copy fails the build instead of silently publishing.
 */
function assertReviewed(slug: string, data: Record<string, unknown>) {
  const missing = (["title", "description", "category", "date", "reviewedBy", "reviewedOn"] as const).filter(
    (k) => !data[k]
  );
  if (missing.length > 0) {
    throw new Error(
      `content/blog/${slug}.md is missing required frontmatter: ${missing.join(", ")}. ` +
        `Posts must be human-reviewed and signed off (reviewedBy/reviewedOn) before publishing.`
    );
  }
}

export function getAllPosts(): BlogPost[] {
  if (!fs.existsSync(BLOG_DIR)) return [];

  const posts = fs
    .readdirSync(BLOG_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((file): BlogPost => {
      const slug = file.replace(/\.md$/, "");
      const { data, content } = matter(fs.readFileSync(path.join(BLOG_DIR, file), "utf8"));
      assertReviewed(slug, data);

      return {
        slug,
        title: data.title,
        description: data.description,
        category: data.category,
        date: data.date,
        author: data.author ?? "Urban Pest Solution",
        tags: data.tags ?? [],
        reviewedBy: data.reviewedBy,
        reviewedOn: data.reviewedOn,
        keyword: data.keyword,
        faqs: data.faqs ?? [],
        content,
        readingMinutes: readingMinutes(content),
      };
    });

  return posts.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getAllPostMeta(): BlogPostMeta[] {
  return getAllPosts().map(({ content: _content, ...meta }) => meta);
}

export function getPostBySlug(slug: string): BlogPost | undefined {
  return getAllPosts().find((p) => p.slug === slug);
}

export function getAllSlugs(): string[] {
  return getAllPosts().map((p) => p.slug);
}

export function getPostsByCategory(category: BlogCategory): BlogPostMeta[] {
  return getAllPostMeta().filter((p) => p.category === category);
}

/** Categories that actually have posts, with counts — for filter chips. */
export function getUsedCategories(): { key: BlogCategory; label: string; count: number }[] {
  const posts = getAllPostMeta();
  return blogCategories
    .map((c) => ({ ...c, count: posts.filter((p) => p.category === c.key).length }))
    .filter((c) => c.count > 0);
}

/** Same category first, newest first. */
export function getRelatedPosts(post: BlogPostMeta, limit = 3): BlogPostMeta[] {
  const others = getAllPostMeta().filter((p) => p.slug !== post.slug);
  const sameCategory = others.filter((p) => p.category === post.category);
  return [...sameCategory, ...others.filter((p) => p.category !== post.category)].slice(0, limit);
}
