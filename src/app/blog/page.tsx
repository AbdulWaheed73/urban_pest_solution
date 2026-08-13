import type { Metadata } from "next";
import { HeroSection } from "@/components/sections/hero-section";
import { SectionHeading } from "@/components/shared/section-heading";
import { CTASection } from "@/components/sections/cta-section";
import { BlogIndex } from "@/components/blog/blog-index";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema, OG_IMAGE } from "@/lib/seo";
import { getAllPostMeta, getUsedCategories } from "@/lib/blog";

export const metadata: Metadata = {
  title: "Pest Control Insights — Blog",
  description:
    "Practical, field-tested guidance on pest prevention, identification, and treatment from the Urban Pest Solution team — written and reviewed by working IPM professionals.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Pest Control Insights — Urban Pest Solution",
    description:
      "Practical, field-tested guidance on pest prevention, identification, and treatment from working IPM professionals.",
    url: "/blog",
    type: "website",
    images: [{ url: OG_IMAGE, alt: "Urban Pest Solution" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pest Control Insights — Urban Pest Solution",
    description:
      "Practical, field-tested guidance on pest prevention, identification, and treatment.",
    images: [OG_IMAGE],
  },
};

export default function BlogPage() {
  const posts = getAllPostMeta();
  const categories = getUsedCategories();

  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
        ])}
      />

      <HeroSection
        title="Pest Control Insights"
        subtitle="Practical guidance from the field — prevention, identification, and treatment, written and reviewed by working IPM professionals."
        compact
      />

      <section className="relative py-24">
        <div className="dot-pattern pointer-events-none absolute inset-0 opacity-[0.025]" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            badge="Blog"
            title="Guidance You Can Actually Use"
            subtitle="Every article is written against real questions we get on site, and reviewed by our team before it goes live."
          />

          {posts.length > 0 ? (
            <BlogIndex posts={posts} categories={categories} />
          ) : (
            <div className="py-20 text-center">
              <h3 className="mb-2 text-xl font-bold text-charcoal">
                Articles are on the way
              </h3>
              <p className="text-sm text-slate-mid">
                Our first guides are being written and reviewed. Check back soon.
              </p>
            </div>
          )}
        </div>
      </section>

      <CTASection />
    </>
  );
}
