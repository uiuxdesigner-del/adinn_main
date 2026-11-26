import Image from "next/image";
import Link from "next/link";
import { verticals } from "@/lib/verticals";

/** Short line under each service name, and where to focus the 16:10 crop of the 16:9 photograph. */
const copy: Record<string, { line: string; pos: string }> = {
  outdoor: { line: "Be seen along everyday routes.", pos: "85% 50%" },
  roadshows: { line: "Take your brand to local audiences.", pos: "65% 50%" },
  events: { line: "Give people a reason to get involved.", pos: "75% 50%" },
  signage: { line: "Make every store easy to recognise.", pos: "70% 50%" },
  fixtures: { line: "Put your products in the spotlight.", pos: "65% 50%" },
  printing: { line: "Bring your campaign into the store.", pos: "63% 50%" },
  wall: { line: "Stay visible in local neighbourhoods.", pos: "80% 50%" },
  digital: { line: "Turn online attention into enquiries.", pos: "70% 50%" },
};

/**
 * "Our Services": eight open, image-led cards (4 x 2 on desktop, 2 on tablet, 1 on mobile). Each whole card is one link to the
 * service page. Hover only scales the photograph inside its clipped frame and nudges the arrow; nothing else moves.
 */
export function ServiceGrid() {
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-y-11">
      {verticals.map((v, i) => {
        const c = copy[v.id];
        if (!c) return null;
        return (
          <li key={v.id}>
            <Link
              href={`/verticals/${v.id}`}
              className="group block cursor-pointer rounded-[14px] outline-offset-4 focus-visible:outline-2 focus-visible:outline-ink"
            >
              <div className="relative aspect-[16/10] overflow-hidden rounded-[14px] bg-line [isolation:isolate]">
                <Image
                  src={`/services/${v.id}.webp`}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                  priority={i < 4}
                  style={{ objectPosition: c.pos }}
                  className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.025] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
              </div>
              <h2 className="mt-4 flex items-start gap-2 text-[1.125rem] font-medium leading-[1.3] transition-colors duration-300 group-hover:text-brand motion-reduce:transition-none md:text-[1.25rem]">
                <span>{v.name}</span>
                <svg
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="mt-[0.3em] shrink-0 text-brand transition-transform duration-300 ease-out group-hover:translate-x-[3px] group-hover:-translate-y-[3px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0"
                >
                  <path d="M4 12 12 4M5.5 4H12v6.5" />
                </svg>
              </h2>
              <p className="mt-1 text-[0.9375rem] leading-snug text-ash">{c.line}</p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
