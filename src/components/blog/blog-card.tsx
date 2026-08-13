import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import type { BlogPostMeta } from "@/types";
import { categoryLabel } from "@/lib/blog-meta";

export function BlogCard({ post }: { post: BlogPostMeta }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group hover-card-premium flex flex-col overflow-hidden rounded-2xl bg-white border border-black/5"
    >
      <div className="flex flex-1 flex-col p-6">
        <div className="mb-3 flex items-center gap-3">
          <span className="rounded-full bg-forest-light px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-forest">
            {categoryLabel(post.category)}
          </span>
          <span className="flex items-center gap-1 text-xs text-slate-mid">
            <Clock className="h-3.5 w-3.5" />
            {post.readingMinutes} min read
          </span>
        </div>

        <h3 className="text-lg font-bold leading-snug text-charcoal transition-colors group-hover:text-forest">
          {post.title}
        </h3>

        <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-mid line-clamp-3">
          {post.description}
        </p>

        <div className="mt-5 flex items-center justify-between border-t border-black/5 pt-4">
          <time dateTime={post.date} className="text-xs text-slate-mid">
            {new Date(post.date).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </time>
          <span className="flex items-center gap-1 text-xs font-semibold text-forest">
            Read
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
