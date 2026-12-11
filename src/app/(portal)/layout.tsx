import type { Metadata } from "next";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: { default: "Portal", template: "%s | Urban Pest Solution Portal" },
  robots: { index: false, follow: false },
};

/**
 * Portal route group. No public-site chrome. Role-specific shells live in
 * `admin/layout.tsx`, `client/layout.tsx` and `me/layout.tsx`.
 */
export default function PortalLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <TooltipProvider>
      <div className="flex min-h-full flex-1 flex-col bg-background">{children}</div>
      <Toaster position="top-center" richColors closeButton />
    </TooltipProvider>
  );
}
