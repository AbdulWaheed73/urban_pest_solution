import type { Metadata, Viewport } from "next";
import { requireUser } from "@/lib/portal/auth";
import { MeNav } from "@/components/shell/me-nav";

export const metadata: Metadata = {
  title: { default: "UPS Field", template: "%s · UPS Field" },
  manifest: "/me/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "UPS Field" },
};

export const viewport: Viewport = {
  themeColor: "#2E3692",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default async function MeLayout({ children }: { children: React.ReactNode }) {
  await requireUser("employee");
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b bg-background/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur box-content">
        <span className="size-2.5 rounded-full bg-forest" aria-hidden />
        <p className="text-sm font-semibold tracking-wide text-forest">UPS Field</p>
      </header>
      <main id="main" className="flex-1 px-4 pt-5 pb-24">
        {children}
      </main>
      <MeNav />
    </div>
  );
}
