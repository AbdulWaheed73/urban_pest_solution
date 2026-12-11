import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { MobileCtaBar } from "@/components/layout/mobile-cta-bar";
import { CookieBanner } from "@/components/layout/cookie-banner";
import { CartProvider } from "@/providers/cart-provider";

/**
 * Public-site chrome: navbar, footer, floating CTAs, cookie banner.
 * Used by the (marketing) route group layout and by the global 404 page so
 * the portal route group can render without any of it.
 */
export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <div className="flex min-h-full flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <Navbar />
        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>
        <Footer />
        <WhatsAppButton />
        <MobileCtaBar />
        <CookieBanner />
      </div>
    </CartProvider>
  );
}
