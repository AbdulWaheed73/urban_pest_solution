import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { siteConfig } from "@/data/site-config";
import { OG_IMAGE } from "@/lib/seo";
import { telHref } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "The terms that apply when you use the Urban Pest Solution website and request our pest control services.",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "Terms and Conditions | Urban Pest Solution",
    description:
      "The terms that apply when you use the Urban Pest Solution website and request our services.",
    url: "/terms",
    type: "website",
    images: [OG_IMAGE],
  },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms and Conditions"
      subtitle="The ground rules for using our website and requesting our services."
      lastUpdated="24 September 2026"
    >
      <p>
        These terms apply to your use of <strong>urbanpestsolution.com</strong>{" "}
        (the &quot;website&quot;), operated by {siteConfig.companyName}. By using the
        website you agree to them. If you do not agree, please do not use the website.
      </p>

      <h2>Information on this website</h2>
      <p>
        The content on this website — including our Pest Library, blog articles and
        Academy pages — is provided for general information only. It is not a
        substitute for an on-site inspection or professional advice for your specific
        property. Pest control products and treatments should only be applied by
        trained, licensed professionals.
      </p>

      <h2>Quotes and services</h2>
      <p>
        Submitting an enquiry does not create a contract. Any quote we provide is based
        on the information available at the time and may change after an inspection.
        The scope, schedule, price and any service guarantee for a job are those agreed
        with you in writing before work begins, and those written terms take priority
        over anything on this website.
      </p>
      <p>
        To allow treatments to work safely and effectively, you agree to follow the
        preparation and safety instructions our technicians give you, including any
        re-entry times.
      </p>

      <h2>Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>use the website for any unlawful purpose;</li>
        <li>submit false, misleading or spam enquiries through our contact form;</li>
        <li>attempt to disrupt, damage or gain unauthorised access to the website or its systems.</li>
      </ul>

      <h2>Intellectual property</h2>
      <p>
        The website&apos;s text, graphics, logos and design belong to{" "}
        {siteConfig.companyName} or are used with permission. You may view and share
        pages for personal, non-commercial use, but you may not copy or republish our
        content without written permission.
      </p>

      <h2>Third-party links</h2>
      <p>
        The website links to third-party services such as WhatsApp, Facebook, Instagram
        and TikTok. We are not responsible for their content or privacy practices.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        We work to keep the website accurate and available, but we provide it &quot;as
        is&quot; without warranties of any kind. To the extent permitted by law, we are
        not liable for any loss arising from your use of, or reliance on, the website.
        Nothing in these terms limits any rights you have under applicable law.
      </p>

      <h2>Privacy</h2>
      <p>
        How we handle your information is explained in our{" "}
        <Link href="/privacy-policy">Privacy Policy</Link>.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of Pakistan, and the courts of Lahore have
        jurisdiction over any dispute relating to them.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        We may update these terms from time to time. The &quot;Last updated&quot; date
        at the top of this page shows when they were last changed.
      </p>

      <h2>Contact us</h2>
      <p>
        Questions about these terms? Use our <Link href="/contact">contact form</Link>{" "}
        or call <a href={telHref(siteConfig.phone)}>{siteConfig.phone}</a>.
      </p>
    </LegalPage>
  );
}
