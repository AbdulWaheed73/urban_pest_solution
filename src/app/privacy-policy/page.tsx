import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { siteConfig } from "@/data/site-config";
import { OG_IMAGE } from "@/lib/seo";
import { telHref } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Urban Pest Solution collects, uses and protects the information you share with us through our website and contact form.",
  alternates: { canonical: "/privacy-policy" },
  openGraph: {
    title: "Privacy Policy | Urban Pest Solution",
    description:
      "How Urban Pest Solution collects, uses and protects the information you share with us.",
    url: "/privacy-policy",
    type: "website",
    images: [OG_IMAGE],
  },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      subtitle="What we collect, why we collect it, and how we look after it."
      lastUpdated="24 September 2026"
    >
      <p>
        {siteConfig.companyName} (&quot;we&quot;, &quot;us&quot;) respects your privacy.
        This policy explains what information we collect when you use{" "}
        <strong>urbanpestsolution.com</strong> or contact us, and how we use it.
      </p>

      <h2>Information we collect</h2>
      <p>
        <strong>Information you give us.</strong> When you submit our contact form we
        receive your name, email address, subject, message and — if you choose to
        provide it — your phone number. If you call us or message us on WhatsApp, we
        receive the details you share in that conversation.
      </p>
      <p>
        <strong>Usage information.</strong> We use privacy-friendly analytics
        (Cloudflare Web Analytics and Vercel Analytics) to understand how many people
        visit the site and which pages they view. These tools collect aggregated data
        such as page URLs, referring site, country, browser and device type. They do
        not use cookies and do not identify you personally.
      </p>

      <h2>How we use your information</h2>
      <ul>
        <li>To reply to your enquiry and send you a confirmation email.</li>
        <li>To provide quotes, schedule inspections and carry out the services you request.</li>
        <li>To improve our website and services based on aggregated visitor trends.</li>
      </ul>
      <p>We do not sell, rent or trade your personal information.</p>

      <h2>Who we share it with</h2>
      <p>
        We only share information with the service providers that help us run this
        website:
      </p>
      <ul>
        <li><strong>Vercel</strong> — hosts the website and provides visitor analytics.</li>
        <li><strong>Cloudflare</strong> — provides visitor analytics.</li>
        <li><strong>Resend</strong> — delivers contact-form messages to our inbox and sends your confirmation email.</li>
        <li><strong>WhatsApp (Meta)</strong> — if you choose to chat with us through the WhatsApp button.</li>
      </ul>
      <p>
        We may also disclose information where required by law or to protect our
        rights, customers or staff.
      </p>

      <h2>Cookies</h2>
      <p>
        Our website does not use advertising or tracking cookies. Our analytics tools
        are cookie-free. Your browser may store small preferences locally (for example,
        that you have dismissed our cookie notice); this information never leaves your
        device.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep enquiry emails for as long as needed to respond to you and to maintain
        records of the services we provide, after which they are deleted.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask us to access, correct or delete the personal information we hold
        about you at any time. You can also block analytics scripts using your
        browser&apos;s privacy settings or a content blocker.
      </p>

      <h2>Children</h2>
      <p>
        Our website is not directed at children, and we do not knowingly collect
        personal information from children.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        We may update this policy from time to time. The &quot;Last updated&quot; date at
        the top of this page shows when it was last changed.
      </p>

      <h2>Contact us</h2>
      <p>
        For any privacy question or request, reach us through our{" "}
        <Link href="/contact">contact form</Link>, call{" "}
        <a href={telHref(siteConfig.phone)}>{siteConfig.phone}</a>, or write to us at{" "}
        {siteConfig.address}.
      </p>
    </LegalPage>
  );
}
