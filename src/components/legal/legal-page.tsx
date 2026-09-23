import { HeroSection } from "@/components/sections/hero-section";

interface LegalPageProps {
  title: string;
  subtitle: string;
  lastUpdated: string;
  children: React.ReactNode;
}

/** Shared shell for the Privacy Policy and Terms pages. */
export function LegalPage({ title, subtitle, lastUpdated, children }: LegalPageProps) {
  return (
    <>
      <HeroSection title={title} subtitle={subtitle} compact />
      <section className="py-16 lg:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <p className="mb-10 text-sm text-slate-mid">Last updated: {lastUpdated}</p>
          <div className="prose prose-slate max-w-none prose-headings:scroll-mt-28 prose-headings:font-bold prose-headings:text-charcoal prose-h2:mt-10 prose-h2:text-xl prose-p:text-slate-mid prose-p:leading-relaxed prose-li:text-slate-mid prose-strong:text-charcoal prose-a:text-forest prose-a:no-underline hover:prose-a:underline">
            {children}
          </div>
        </div>
      </section>
    </>
  );
}
