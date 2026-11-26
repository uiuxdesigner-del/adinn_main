/**
 * The homepage "Eight connected services" section (components/home/services-showcase.tsx). Hidden for now: set to true to show
 * it again. While it is hidden, links that would jump to it go to the services overview page instead.
 */
export const SHOW_SERVICES_SECTION = false;
export const SERVICES_HREF = SHOW_SERVICES_SECTION ? "/#services" : "/verticals";

export const mainNav = [
  { href: "/explore", label: "Explore Adinn" },
  { href: SERVICES_HREF, label: "Services" },
  { href: "/work", label: "Our Work" },
  { href: "/about", label: "About Adinn" },
  { href: "/contact", label: "Contact" },
] as const;

export const utilityNav = [
  { href: "/careers", label: "Careers" },
  { href: "/investors", label: "Investor Information" },
] as const;

export const ENQUIRY_HREF = "/contact#enquiry";

/** Enquiry link that preselects a solution (`solution:<id>`) or service (`service:<id>`) in the form. */
export const enquiryHref = (interest: string) =>
  `/contact?interest=${encodeURIComponent(interest)}#enquiry`;
