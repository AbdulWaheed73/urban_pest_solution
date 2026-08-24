import { SiteConfig } from "@/types";
import { SHOP_ENABLED } from "@/lib/features";

export const siteConfig: SiteConfig = {
  companyName: "Urban Pest Solution",
  tagline: "An Environmental Perspective",
  phone: "+92 300 9718063",
  // Public email intentionally omitted — enquiries come through the
  // contact form (/api/contact), which relays to the team via Resend.
  address: "106-A, Str. 15, State Life Housing Society, Lahore, Pakistan",
  businessHours: [
    { day: "Monday - Friday", hours: "9:00 AM - 6:00 PM" },
    { day: "Saturday", hours: "10:00 AM - 4:00 PM" },
    { day: "Sunday", hours: "Closed" },
  ],
  socialLinks: [
    {
      platform: "Facebook",
      url: "https://www.facebook.com/urbanpestsolutionss",
      icon: "Facebook",
    },
    {
      platform: "Instagram",
      url: "https://www.instagram.com/urbanpestsolutionss/",
      icon: "Instagram",
    },
    {
      platform: "TikTok",
      url: "https://www.tiktok.com/@urbanpestsolution",
      icon: "TikTok",
    },
  ],
  navLinks: [
    { label: "Home", href: "/" },
    { label: "Services", href: "/services" },
    { label: "Commercial", href: "/commercial" },
    { label: "Residential", href: "/residential" },
    { label: "Pest Library", href: "/library" },
    { label: "Academy", href: "/academy" },
    { label: "Blog", href: "/blog" },
    ...(SHOP_ENABLED ? [{ label: "Shop", href: "/shop" }] : []),
    { label: "Contact", href: "/contact" },
  ],
};
