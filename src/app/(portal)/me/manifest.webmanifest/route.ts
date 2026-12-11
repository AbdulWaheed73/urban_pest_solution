export const dynamic = "force-static";

export function GET() {
  const manifest = {
    name: "Urban Pest Solution Field",
    short_name: "UPS Field",
    description: "Check-in and attendance for Urban Pest Solution field staff.",
    start_url: "/me",
    scope: "/me",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#2E3692",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "content-type": "application/manifest+json; charset=utf-8" },
  });
}
