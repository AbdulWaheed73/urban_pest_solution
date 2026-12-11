import { ImageResponse } from "next/og";
import { getAllPosts, getPostBySlug, categoryLabel } from "@/lib/blog";

export const alt = "Urban Pest Solution — Article";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

// In Next 16 the image function's `params` is a Promise — synchronous access
// was removed. (generateImageMetadata still receives them synchronously.)
export default async function BlogOpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background:
            "linear-gradient(135deg, #0e2e1a 0%, #14532d 45%, #1f6f3f 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "#8ee6a8",
          }}
        >
          <div
            style={{
              width: 16,
              height: 16,
              borderRadius: 9999,
              background: "#8ee6a8",
            }}
          />
          {post ? categoryLabel(post.category) : "Insights"}
        </div>

        <div
          style={{
            display: "flex",
            fontSize: post && post.title.length > 60 ? 60 : 72,
            fontWeight: 800,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
            maxWidth: 1000,
          }}
        >
          {post ? post.title : "Urban Pest Solution"}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            fontSize: 26,
          }}
        >
          <div style={{ display: "flex", fontWeight: 600, color: "#facc7a" }}>
            urbanpestsolution.com
          </div>
          {post && (
            <div style={{ display: "flex", color: "rgba(255,255,255,0.75)" }}>
              {post.readingMinutes} min read
            </div>
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}

// No filesystem on Cloudflare Workers: unknown slugs must 404 at build-time knowledge, not read content/ at runtime.
export const dynamicParams = false;
