import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "..", "..");
export const BLOG_DIR = path.join(ROOT, "content", "blog");
export const DRAFTS_DIR = path.join(ROOT, "content", "drafts");
export const KEYWORDS_FILE = path.join(ROOT, "content", "keywords.json");

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function slugify(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function readMarkdownDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, file), "utf8"));
      return { slug: file.replace(/\.md$/, ""), ...data, content };
    });
}

export function getPublishedPosts() {
  return readMarkdownDir(BLOG_DIR);
}

export function getDraftPosts() {
  return readMarkdownDir(DRAFTS_DIR);
}

/**
 * Every keyword already spoken for, whether live or sitting in the queue.
 * Checking drafts too is what stops a nightly run from writing the same
 * article five times while it waits for review.
 */
export function getClaimedKeywords() {
  const claimed = new Set();
  for (const post of [...getPublishedPosts(), ...getDraftPosts()]) {
    if (post.keyword) claimed.add(post.keyword.toLowerCase());
    if (post.title) claimed.add(slugify(post.title));
    claimed.add(post.slug);
  }
  return claimed;
}

export function isClaimed(keyword) {
  const claimed = getClaimedKeywords();
  return claimed.has(keyword.toLowerCase()) || claimed.has(slugify(keyword));
}

/** Seed keywords — the fallback when GSC isn't configured or returns nothing. */
export function getSeedKeywords() {
  if (!fs.existsSync(KEYWORDS_FILE)) return [];
  const parsed = JSON.parse(fs.readFileSync(KEYWORDS_FILE, "utf8"));
  return parsed.keywords ?? [];
}

/**
 * Brand-voice + factual grounding for the writer. Real published posts are the
 * best voice sample; before any exist we fall back to the pest library, which
 * is hand-written by the team and carries the house tone anyway.
 */
export function getStyleSamples(limit = 3) {
  const posts = getPublishedPosts()
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, limit);

  return posts.map((p) => ({
    title: p.title,
    excerpt: p.content.slice(0, 1500),
  }));
}

/** The site's own pest data, so the writer cites real services, not invented ones. */
export function getSiteContext() {
  const read = (rel) => {
    const file = path.join(ROOT, "src", "data", rel);
    return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  };
  // Trimmed: enough for grounding without blowing the prompt budget.
  return {
    pestLibrary: read("pest-library.ts").slice(0, 12000),
    services: read("services.ts").slice(0, 4000),
  };
}

export function draftPath(slug) {
  return path.join(DRAFTS_DIR, `${slug}.md`);
}

export function publishedPath(slug) {
  return path.join(BLOG_DIR, `${slug}.md`);
}
