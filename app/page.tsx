import type { Metadata } from "next";
import {
  Cases,
  FinalConversion,
  Hero,
  Services,
  Solutions,
  WhyAdinn,
} from "@/components/home/sections";
import { ClientsShowcase } from "@/components/clients/clients-showcase";
import { Testimonials } from "@/components/home/testimonials";
import { BriefBanner } from "@/components/services/brief-banner";
import { campaigns } from "@/lib/client-showcase";
import { contact, social } from "@/config/site";
import { SHOW_SERVICES_SECTION } from "@/lib/navigation";
import { safeHttpUrl } from "@/lib/links";
import { siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: "ADINN | Complete Marketing Solutions for Business Growth" },
  description:
    "Adinn brings strategy, creativity, media and on-ground execution together: outdoor, roadshows, events, signage, retail fixtures, printing, wall painting and digital marketing across South India.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "ADINN Advertising Services Ltd.",
    url: siteUrl,
    logo: `${siteUrl}/Adinn.png`,
    ...(contact.phone ? { telephone: contact.phone } : {}),
    ...(contact.email ? { email: contact.email } : {}),
    address: contact.offices.map((o) => ({
      "@type": "PostalAddress",
      name: o.name,
      streetAddress: o.address,
      addressCountry: "IN",
    })),
    sameAs: social.flatMap((s) => {
      const u = safeHttpUrl(s.url);
      return u ? [u] : [];
    }),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organization).replace(/</g, "\\u003c") }}
      />
      <Hero />
      <ClientsShowcase campaigns={campaigns} />
      <Solutions />
      {SHOW_SERVICES_SECTION && <Services />}
      <WhyAdinn />
      <Cases />
      <BriefBanner href="/contact#enquiry" />
      <Testimonials />
      <FinalConversion />
    </>
  );
}
