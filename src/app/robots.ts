import { MetadataRoute } from "next";
import { SHOP_ENABLED } from "@/lib/features";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://urbanpestsolution.com";

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: SHOP_ENABLED ? ["/api/"] : ["/api/", "/shop"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
