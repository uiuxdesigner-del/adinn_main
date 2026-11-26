import Link from "next/link";
import { Container } from "@/components/ui";
import { GlassTileBackground } from "@/components/services/glass-tile-background";

/**
 * "Have a brief?" banner for the Services page: full width, edge to edge. The text and button are plain HTML above an
 * animated glass-tile background; the content keeps the site's usual side padding (Container).
 */
export function BriefBanner({ href }: { href: string }) {
  return (
    <section
      aria-labelledby="brief-heading"
      className="relative isolate flex min-h-[340px] items-center overflow-hidden bg-[#090B10] md:min-h-[380px] lg:min-h-[440px]"
    >
      <GlassTileBackground />
      {/* keeps the text readable: a restrained darkening on the text side only */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(9,11,16,0.88)_0%,rgba(9,11,16,0.7)_55%,rgba(9,11,16,0.3)_100%)] md:bg-[linear-gradient(90deg,rgba(9,11,16,0.92)_0%,rgba(9,11,16,0.72)_36%,rgba(9,11,16,0)_70%)]"
      />
      <Container className="relative py-12 md:py-14">
        <div className="max-w-[40rem]">
          <h2
            id="brief-heading"
            className="text-[clamp(2rem,1.3rem+3.2vw,4rem)] font-medium leading-[1.05] text-white"
          >
            Have a brief?
          </h2>
          <p className="mt-4 text-[clamp(1.125rem,1.05rem+0.35vw,1.25rem)] leading-snug text-[#d9dce2]">
            Tell us what you need.
          </p>
          <Link
            href={href}
            className="mt-6 inline-flex h-12 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-white px-6 text-base font-medium text-ink transition-colors duration-200 hover:bg-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Discuss Your Project
            <span aria-hidden="true" className="leading-none">
              →
            </span>
          </Link>
        </div>
      </Container>
    </section>
  );
}
