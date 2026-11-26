/**
 * Client testimonials for the homepage "What our clients say" section (components/home/testimonials.tsx).
 *
 * The supplied sample reviews are explicitly labeled and do not represent named client endorsements.
 * Add approved client testimonials to `approvedTestimonials` to replace the samples.
 */
export type Testimonial = {
  id: string;
  /** One short approved line, shown under the carousel. */
  quote: string;
  /** Client (person or company) name, shown under the carousel. */
  name: string;
  role?: string;
  company?: string;
  /** Landscape image (3:2 works best) from this site, so the carousel canvas can read it. */
  image: { src: string; alt: string };
  /** Only when a real destination exists, e.g. "/work#spr-india". */
  href?: string;
};

export const approvedTestimonials: Testimonial[] = [];

const sampleReviews = [
  {
    quote: "The team kept us informed from planning to installation. Having one point of contact made the rollout easier to manage.",
    lines: ["The team kept us informed from", "planning to installation. Having one", "point of contact made the rollout", "easier to manage."],
    category: "Outdoor / OOH",
  },
  {
    quote: "The on-ground team helped keep the event organised.",
    lines: ["The on-ground team helped keep", "the event organised."],
    category: "",
  },
  {
    quote: "Clear updates and a consistent finish across locations.",
    lines: ["Clear updates and a consistent", "finish across locations."],
    category: "",
  },
];

/** Content images preserve the existing canvas carousel's layout and motion. */
function samplePanel(review: (typeof sampleReviews)[number]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600">
    <rect width="900" height="600" fill="#f4f0eb"/>
    <g font-family="Arial, Helvetica, sans-serif">
      <text x="72" y="135" font-family="Georgia, serif" font-size="110" fill="#8b0a0a">“</text>
      <text x="828" y="86" text-anchor="end" font-size="23" fill="#626262">Sample review</text>
      <text x="72" y="180" font-size="44" letter-spacing="-1" fill="#080808">${review.lines.map((line, i) => `<tspan x="72" dy="${i === 0 ? 0 : 59}">${line}</tspan>`).join("")}</text>
      <circle cx="112" cy="478" r="40" fill="#d6d3ce"/>
      <text x="112" y="490" text-anchor="middle" font-size="30" fill="#333333">CL</text>
      <text x="182" y="470" font-size="28" font-weight="600" fill="#080808">Client name</text>
      <text x="182" y="506" font-size="23" fill="#626262">Marketing team · Company</text>
      <text x="828" y="510" text-anchor="end" font-size="23" fill="#626262">${review.category}</text>
    </g>
  </svg>`;
  return {
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    alt: `Sample review: ${review.quote} Client name. Marketing team · Company.${review.category ? ` ${review.category}.` : ""}`,
  };
}

// Retain eight carousel positions using only the three supplied sample quotes.
export const sampleTestimonialPanels = [0, 1, 2, 0, 1, 2, 1, 2].map((i) => samplePanel(sampleReviews[i]));
