import Link from "next/link";
import { Phone, ClipboardCheck } from "lucide-react";
import { siteConfig } from "@/data/site-config";
import { telHref } from "@/lib/utils";

/**
 * Sticky bottom action bar — phones and small tablets only (hidden from
 * `md:` up, where the navbar CTAs are always in view). The root layout pads
 * <body> by the same height so the footer is never hidden behind it.
 */
export function MobileCtaBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_-12px_rgba(0,0,0,0.15)] backdrop-blur-xl md:hidden">
      <div className="grid h-16 grid-cols-2 gap-2.5 px-3 py-2.5">
        <a
          href={telHref(siteConfig.phone)}
          className="flex items-center justify-center gap-2 rounded-xl border border-forest/20 text-sm font-semibold text-forest transition-colors active:bg-forest-light"
        >
          <Phone className="h-4 w-4" />
          Call Now
        </a>
        <Link
          href="/contact"
          className="flex items-center justify-center gap-2 rounded-xl bg-forest text-sm font-semibold text-white shadow-md shadow-forest/25 transition-colors active:bg-forest-dark"
        >
          <ClipboardCheck className="h-4 w-4" />
          Free Quote
        </Link>
      </div>
    </div>
  );
}
