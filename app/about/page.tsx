import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HeroIntro, Reveal } from "@/components/motion/reveal";
import { ButtonLink, Container } from "@/components/ui";
import { contact } from "@/config/site";
import { photos } from "@/lib/images";
import "./about.css";

export const metadata: Metadata = {
  title: "About Adinn",
  description:
    "Meet the connected Adinn teams that plan, produce and deliver advertising across South India.",
};

const figures = [
  { value: "550+", label: "Hoardings across South India" },
  { value: "250+", label: "Mobile vans" },
  { value: "150+", label: "LED display vehicles" },
] as const;

const capabilities = [
  {
    title: "Roadshows",
    text: "GPS-enabled, RTO-approved vehicles help teams follow deployment.",
  },
  {
    title: "Events & Activations",
    text: "Creative, fabrication and trained on-ground teams work together.",
  },
  {
    title: "Retail Fixtures",
    text: "Production machinery supports consistent fixtures and shop-in-shop units across locations.",
  },
  {
    title: "Wall Advertising",
    text: "Geo-tagged work and defined workflows help teams track delivery.",
  },
] as const;

const commitments = [
  {
    title: "Clear communication",
    text: "A shared brief, straightforward conversations and updates as the work moves.",
  },
  {
    title: "Care in the details",
    text: "Attention to the creative, the materials and how the finished work appears on site.",
  },
  {
    title: "Teams that work together",
    text: "Planning, production and execution coordinated around the same project.",
  },
] as const;

export default function AboutPage() {
  const heroPhoto = photos.outdoor;
  const productionPhoto = photos.production;

  return (
    <>
      <section className="ab-hero" aria-labelledby="about-heading">
        <Container>
          <HeroIntro className="ab-hero-copy">
            <h1 id="about-heading" className="ab-h1">
              One brief. From planning to the ground.
            </h1>
            <p className="ab-lead">
              We bring outdoor, roadshows, events, retail branding, print, wall advertising and digital together. Use one service or build a campaign across several—with one team coordinating the work.
            </p>
            <p className="ab-facts">24+ years in advertising · Four city offices · South India</p>
          </HeroIntro>

          <figure className="ab-hero-figure">
            <div className="ab-hero-image">
              <Image
                src={heroPhoto.src}
                alt={heroPhoto.alt}
                fill
                priority
                sizes="(min-width: 1360px) 1280px, 100vw"
                className="ab-image"
                style={{ objectPosition: heroPhoto.position }}
              />
            </div>
            <figcaption className="ab-caption">Anna Salai, Chennai · Illustrative photograph</figcaption>
          </figure>
        </Container>
      </section>

      <section className="ab-work" aria-labelledby="work-heading">
        <Container>
          <Reveal className="ab-work-grid" items="[data-reveal-item]" images>
            <figure className="ab-work-figure" data-reveal-item>
              <div className="ab-work-image" data-photo>
                <Image
                  src={productionPhoto.src}
                  alt={productionPhoto.alt}
                  fill
                  sizes="(min-width: 1024px) 56vw, 100vw"
                  className="ab-image"
                  style={{ objectPosition: productionPhoto.position }}
                />
              </div>
              <figcaption className="ab-caption">Production work in Wayanad · Illustrative photograph</figcaption>
            </figure>
            <div className="ab-work-copy" data-reveal-item>
              <h2 id="work-heading" className="ab-h2">Different teams. The same brief.</h2>
              <p>
                A launch might need a hoarding, a roadshow and a store display. Each needs a different skill, but the message should stay consistent.
              </p>
              <p>
                Our teams share the brief and coordinate production and delivery, so you don’t have to start the conversation again with every supplier.
              </p>
            </div>
          </Reveal>
        </Container>
      </section>

      <section className="ab-support" aria-labelledby="support-heading">
        <Container>
          <Reveal>
            <h2 id="support-heading" className="ab-h2">Built to make it happen.</h2>
          </Reveal>

          <Reveal className="ab-stat-wrap" items="[data-reveal-item]">
            <dl className="ab-stats">
              {figures.map((figure) => (
                <div key={figure.label} className="ab-stat" data-reveal-item>
                  <dt>{figure.value}</dt>
                  <dd>{figure.label}</dd>
                </div>
              ))}
            </dl>
            <p className="ab-source">Figures published by Adinn.</p>
          </Reveal>

          <Reveal items="[data-reveal-item]">
            <ul className="ab-capabilities">
              {capabilities.map((capability, index) => (
                <li key={capability.title} data-reveal-item>
                  <span className="ab-row-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{capability.title}</h3>
                  <p>{capability.text}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        </Container>
      </section>

      <section className="ab-approach" aria-labelledby="approach-heading">
        <Container>
          <Reveal>
            <h2 id="approach-heading" className="ab-h2">What you can expect from us.</h2>
          </Reveal>
          <Reveal items="[data-reveal-item]">
            <ol className="ab-commitments">
              {commitments.map((commitment, index) => (
                <li key={commitment.title} data-reveal-item>
                  <span aria-hidden="true">0{index + 1}</span>
                  <h3>{commitment.title}</h3>
                  <p>{commitment.text}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </Container>
      </section>

      <section className="ab-offices" aria-labelledby="offices-heading">
        <Container>
          <Reveal className="ab-office-grid" items="[data-reveal-item]">
            <div data-reveal-item>
              <h2 id="offices-heading" className="ab-h2">Four cities. One connected team.</h2>
              <p className="ab-office-support">Based in Tamil Nadu, working across South India.</p>
              <Link href="/contact" className="ab-text-link">
                Office addresses <span aria-hidden="true">→</span>
              </Link>
            </div>
            <ul className="ab-city-list" data-reveal-item>
              {contact.offices.map((office) => (
                <li key={office.name}>{office.name}</li>
              ))}
            </ul>
          </Reveal>
        </Container>
      </section>

      <section className="ab-cta" aria-labelledby="about-cta-heading">
        <Container>
          <Reveal className="ab-cta-inner" items="[data-reveal-item]">
            <div data-reveal-item>
              <h2 id="about-cta-heading" className="ab-h2">Tell us what you’re planning.</h2>
              <p>We’ll help you find the right service and team.</p>
            </div>
            <div className="ab-cta-actions" data-reveal-item>
              <ButtonLink href="/contact#enquiry">Discuss your project</ButtonLink>
              <Link href="/verticals" className="ab-text-link">
                Explore services <span aria-hidden="true">→</span>
              </Link>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
