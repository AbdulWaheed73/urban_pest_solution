"use client";

import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";
import type { BlogCategory, BlogPostMeta } from "@/types";
import { BlogCard } from "@/components/blog/blog-card";

type Category = { key: BlogCategory; label: string; count: number };

/**
 * Client-side filtering over posts read on the server at build time — the fs
 * read stays server-side, this only filters the already-serialized list.
 */
export function BlogIndex({
  posts,
  categories,
}: {
  posts: BlogPostMeta[];
  categories: Category[];
}) {
  const [active, setActive] = useState<BlogCategory | "all">("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      const matchCat = active === "all" || p.category === active;
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
  }, [posts, active, query]);

  const chips: { key: BlogCategory | "all"; label: string; count: number }[] = [
    { key: "all", label: "All Articles", count: posts.length },
    ...categories,
  ];

  return (
    <>
      <div className="mb-14 flex flex-col items-center gap-6">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search articles…"
          aria-label="Search articles"
          className="w-full max-w-md rounded-full border border-black/10 bg-white px-5 py-3 text-sm text-charcoal shadow-sm outline-none transition-colors placeholder:text-slate-mid focus:border-forest"
        />

        <div className="flex flex-wrap justify-center gap-2">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setActive(c.key)}
              aria-pressed={active === c.key}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                active === c.key
                  ? "bg-forest text-white"
                  : "bg-forest-light text-forest hover:bg-forest/10"
              }`}
            >
              {c.label}
              <span className="ml-1.5 opacity-60">{c.count}</span>
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-mid">
          {filtered.length} {filtered.length === 1 ? "article" : "articles"}
        </p>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </div>
      ) : (
        <div className="py-20 text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-forest-light">
            <SearchX className="h-8 w-8 text-forest" />
          </div>
          <h3 className="mb-2 text-xl font-bold text-charcoal">
            No articles match your search
          </h3>
          <p className="text-sm text-slate-mid">
            Try a different keyword or category.
          </p>
        </div>
      )}
    </>
  );
}
