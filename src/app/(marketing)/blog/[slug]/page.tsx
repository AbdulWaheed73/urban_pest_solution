import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock, CalendarDays, ShieldCheck } from "lucide-react";
import { getAllPosts, getPostBySlug, getRelatedPosts, categoryLabel } from "@/lib/blog";
import { BlogContent } from "@/components/blog/blog-content";
import { BlogCard } from "@/components/blog/blog-card";
import { CTASection } from "@/components/sections/cta-section";
import { JsonLd } from "@/components/seo/json-ld";
import { blogArticleSchema, faqSchema, breadcrumbSchema } from "@/lib/seo";

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return { title: "Article Not Found" };

  return {
    title: post.title,
    description: post.description,
    keywords: [...post.tags, "pest control Pakistan", "integrated pest management"],
    authors: [{ name: post.author }],
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.description,
      url: `/blog/${post.slug}`,
      type: "article",
      publishedTime: post.date,
      modifiedTime: post.reviewedOn,
      authors: [post.author],
      tags: post.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const related = getRelatedPosts(post);
  const { content: _content, ...meta } = post;

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  return (
    <>
      <JsonLd
        data={[
          blogArticleSchema(meta),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
          ...(post.faqs && post.faqs.length > 0 ? [faqSchema(post.faqs)] : []),
        ]}
      />

      <article className="relative pt-32 pb-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 text-sm font-semibold text-forest transition-colors hover:text-forest-dark"
          >
            <ChevronLeft className="h-4 w-4" />
            All articles
          </Link>

          <header className="mt-6">
            <span className="inline-block rounded-full bg-forest-light px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-forest">
              {categoryLabel(post.category)}
            </span>

            <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-charcoal sm:text-4xl lg:text-5xl">
              {post.title}
            </h1>

            <p className="mt-5 text-lg leading-relaxed text-slate-mid">
              {post.description}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-mid">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                <time dateTime={post.date}>{formatDate(post.date)}</time>
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {post.readingMinutes} min read
              </span>
              <span>By {post.author}</span>
            </div>

            {/* Reviewer credit. This is the E-E-A-T signal that matters most in
                a health-adjacent niche — and it's guaranteed present, because
                the content layer refuses to build a post without it. */}
            <div className="mt-6 flex items-start gap-3 rounded-xl border border-forest/15 bg-forest-light/50 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
              <p className="text-sm text-slate-mid">
                Reviewed for technical accuracy by{" "}
                <strong className="text-charcoal">{post.reviewedBy}</strong> on{" "}
                {formatDate(post.reviewedOn)}.
              </p>
            </div>

            <div className="mt-8 h-1 w-16 rounded-full bg-gradient-to-r from-forest to-amber" />
          </header>

          <div className="mt-10">
            <BlogContent content={post.content} />
          </div>

          {post.faqs && post.faqs.length > 0 && (
            <section className="mt-14">
              <h2 className="text-2xl font-bold text-charcoal">
                Frequently asked questions
              </h2>
              <dl className="mt-6 space-y-5">
                {post.faqs.map((faq) => (
                  <div
                    key={faq.question}
                    className="rounded-xl border border-black/5 bg-white p-5"
                  >
                    <dt className="font-semibold text-charcoal">{faq.question}</dt>
                    <dd className="mt-2 text-sm leading-relaxed text-slate-mid">
                      {faq.answer}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {post.tags.length > 0 && (
            <div className="mt-12 flex flex-wrap gap-2 border-t border-black/5 pt-6">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-mid"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </article>

      {related.length > 0 && (
        <section className="border-t border-black/5 bg-slate-50/60 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="mb-10 text-2xl font-bold text-charcoal">
              Related articles
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <BlogCard key={r.slug} post={r} />
              ))}
            </div>
          </div>
        </section>
      )}

      <CTASection />
    </>
  );
}

// No filesystem on Cloudflare Workers: unknown slugs must 404 at build-time knowledge, not read content/ at runtime.
export const dynamicParams = false;
