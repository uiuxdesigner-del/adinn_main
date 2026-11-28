import Link from "next/link";
import { Container } from "@/components/ui";
import { GlassTileBackground } from "@/components/services/glass-tile-background";

/**
 * "Have a brief?" banner for the Services page: full width, edge to edge. The text and button are plain HTML above an
 * animated glass-tile background; the content keeps the site's usual side padding (Container).
 */
export function BriefBanner({
  href,
  title = "Have a brief?",
  text = "Tell us what you need.",
  buttonLabel = "Discuss Your Project",
}: {
  href: string;
  title?: string;
  text?: string;
  buttonLabel?: string;
}) {
  return (
    <section
      aria-labelledby="brief-heading"
      className="relative isolate flex min-h-[340px] items-center overflow-hidden bg-[#090B10] md:min-h-[380px] lg:min-h-[400px] min-[1600px]:min-h-[440px]"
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
            className="text-[clamp(2rem,0.6rem+3.6vw,4rem)] font-medium leading-[1.05] text-white"
          >
            {title}
          </h2>
          <p className="mt-4 text-[clamp(1.125rem,1.05rem+0.35vw,1.25rem)] leading-snug text-[#d9dce2]">
            {text}
          </p>
          <Link
            href={href}
            className="btn btn-inverse mt-6"
          >
            {buttonLabel}
            <span aria-hidden="true" className="btn-arrow">
              →
            </span>
          </Link>
        </div>
      </Container>
    </section>
  );
}
