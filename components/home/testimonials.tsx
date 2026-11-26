"use client";

import { useState } from "react";
import { PrismCarousel } from "@/components/home/prism-carousel";
import { approvedTestimonials, sampleTestimonialPanels } from "@/lib/testimonials";
import "./testimonials.css";

const real = approvedTestimonials.length > 0;
const items = real
  ? approvedTestimonials.map((t) => ({ src: t.image.src, alt: t.image.alt, href: t.href }))
  : sampleTestimonialPanels;

/**
 * "What our clients say": a compact image carousel; under it, only the active client's name and one short approved line
 * (when approved testimonials exist), then the previous/next controls. Content: lib/testimonials.ts.
 */
export function Testimonials() {
  const [index, setIndex] = useState(0);
  const t = real ? approvedTestimonials[index] : null;

  return (
    <section aria-labelledby="testimonials-heading" className="tm">
      <h2 id="testimonials-heading" className="tm-heading">
        What our clients say
      </h2>
      <PrismCarousel
        items={items}
        startIndex={0}
        aspect={1.5}
        size={0.39}
        neighborScale={0.66}
        gap={14}
        radius={18}
        saturation={0}
        dim={0.2}
        sweep={1}
        sweepDuration={1.1}
        dispersion={1}
        autoplay={false}
        loop={true}
        captions={false}
        controls={true}
        draggable={true}
        wheel={false}
        backgroundColor="#0A0A0A"
        dpr={2}
        ariaLabel={real ? "Client testimonials. Use the previous and next buttons or drag to explore." : "Sample reviews. Use the previous and next buttons or drag to explore."}
        onIndexChange={setIndex}
      >
        {t && (
          <figure className="tm-caption">
            <figcaption className="tm-name">{t.name}</figcaption>
            <blockquote className="tm-quote">
              <p>{t.quote}</p>
            </blockquote>
          </figure>
        )}
      </PrismCarousel>
    </section>
  );
}
