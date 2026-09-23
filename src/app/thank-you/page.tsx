import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Phone, ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/data/site-config";
import { telHref } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Thank You",
  description: "Thanks for contacting Urban Pest Solution — we'll be in touch shortly.",
  // Only reachable after submitting the contact form, so keep it out of
  // search results.
  robots: { index: false, follow: false },
};

export default function ThankYouPage() {
  return (
    <section className="flex flex-1 items-center justify-center px-4 py-24 sm:py-32">
      <div className="w-full max-w-xl text-center">
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-amber/10 ring-8 ring-amber/5">
          <CheckCircle2 className="h-10 w-10 text-amber" />
        </div>
        <h1 className="mb-4 text-3xl font-extrabold text-charcoal sm:text-4xl">
          Thank you — message received!
        </h1>
        <p className="mb-3 text-slate-mid leading-relaxed">
          Your enquiry is on its way to our team, and we&apos;ve sent a confirmation to
          your email. We&apos;ll get back to you shortly.
        </p>
        <p className="mb-10 text-sm text-slate-mid">
          Need help urgently? Call us on{" "}
          <a
            href={telHref(siteConfig.phone)}
            className="font-semibold text-forest hover:text-forest-dark"
          >
            {siteConfig.phone}
          </a>
          .
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button
            render={<a href={telHref(siteConfig.phone)} />}
            size="lg"
            className="bg-forest text-white hover:bg-forest-dark"
          >
            <Phone className="mr-2 h-4 w-4" />
            Call Now
          </Button>
          <Button render={<Link href="/library" />} size="lg" variant="outline">
            <BookOpen className="mr-2 h-4 w-4" />
            Browse Pest Library
          </Button>
          <Button render={<Link href="/" />} size="lg" variant="ghost">
            Back to Home
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
