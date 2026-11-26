import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CtaLink } from "@/components/cta-link";
import { FilmDialog } from "@/components/services/film-dialog";
import { Container } from "@/components/ui";
import type { VerticalId } from "@/config/site";
import type { CaseStudy } from "@/lib/cases";
import { enquiryHref } from "@/lib/navigation";
import { serviceCopy } from "@/lib/service-copy";
import { serviceDetails } from "@/lib/services";
import { verticalPages } from "@/lib/vertical-pages";
import { verticals } from "@/lib/verticals";

/* One design system for all eight service pages, driven by lib/verticals.ts, lib/services.ts, lib/vertical-pages.ts,
   lib/service-copy.ts and lib/cases.ts. */

const section = "py-10 md:py-16 lg:py-20";
const h2 = "text-[clamp(1.5rem,1.2rem+1.1vw,2.125rem)] font-medium leading-[1.2] text-ink";
const kicker = "text-sm font-medium text-brand";
const btnBase =
  "inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-6 text-[15px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 md:text-base";
const btnDark = `${btnBase} bg-ink text-white hover:bg-[#333] focus-visible:outline-ink`;
const btnLight = `${btnBase} bg-white text-ink hover:bg-line focus-visible:outline-white`;

const nameOf = (id: string) => verticals.find((v) => v.id === id)?.name ?? id;

function Arrow({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`leading-none ${className}`}>
      →
    </span>
  );
}

function Hero({ id, children }: { id: VerticalId; children?: ReactNode }) {
  const v = verticals.find((x) => x.id === id)!;
  const d = serviceDetails.find((x) => x.id === id)!;
  const c = serviceCopy[id];
  return (
    <Container className="pt-6 pb-10 md:pt-10 md:pb-14 lg:pb-16">
      <nav aria-label="Breadcrumb" className="text-sm text-ash">
        <ol className="flex flex-wrap items-center gap-x-2">
          <li>
            <Link href="/verticals" className="hover:text-ink hover:underline underline-offset-4">
              Services
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            {v.name}
          </li>
        </ol>
      </nav>
      <div className="mt-6 grid items-center gap-8 md:mt-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
        <div>
          <p className={kicker}>{v.name}</p>
          <h1 className="mt-3 text-[clamp(1.875rem,1.4rem+1.9vw,3rem)] font-medium leading-[1.12] text-ink">
            {d.showcase.hero}
          </h1>
          <p className="mt-4 max-w-[34rem] text-[clamp(1rem,0.95rem+0.3vw,1.125rem)] leading-relaxed text-ash">{c.intro}</p>
          <div className="mt-7">
            <CtaLink href={enquiryHref(`service:${id}`)} label={`vertical_${id}_hero`} className={btnDark}>
              {c.cta}
              <Arrow />
            </CtaLink>
          </div>
        </div>
        <figure>
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-line">
            <Image
              src={`/services/${id}.webp`}
              alt={c.imageAlt}
              fill
              priority
              sizes="(min-width: 1024px) 700px, 100vw"
              className="object-cover"
            />
          </div>
          <figcaption className="mt-2 text-sm text-ash">Illustrative scene, not completed client work.</figcaption>
        </figure>
      </div>
      {children}
    </Container>
  );
}

function Scope({ id }: { id: VerticalId }) {
  const c = serviceCopy[id];
  const cols = c.scope.length >= 4 ? "lg:grid-cols-4" : c.scope.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";
  return (
    <section aria-labelledby="scope-heading" className={section}>
      <Container>
        <p className={kicker}>What we handle</p>
        <h2 id="scope-heading" className={`${h2} mt-2 max-w-2xl`}>
          {c.scopeHeading}
        </h2>
        <ul className={`mt-8 grid gap-4 sm:grid-cols-2 ${cols} md:gap-5`}>
          {c.scope.map((s) => (
            <li key={s.title} className="rounded-2xl bg-[#f6f6f6] p-6 md:p-7">
              <h3 className="text-xl font-medium text-ink">{s.title}</h3>
              <p className="mt-2 text-base leading-relaxed text-ash">{s.text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** "550+ hoardings around South India (company-stated)." -> "hoardings around South India" */
const factLabel = (text: string) => text.replace(/\s*\(company-stated\)\.?$/, "").replace(/\.$/, "");

function Why({ id }: { id: VerticalId }) {
  const page = verticalPages[id];
  const c = serviceCopy[id];
  const stats = page.evidence.filter((e) => e.value);
  const facts = page.evidence.filter((e) => !e.value);
  return (
    <section aria-labelledby="why-heading" className="pb-10 md:pb-16 lg:pb-20">
      <Container>
        <div className="grid gap-8 rounded-2xl border border-line p-6 md:p-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
          <div>
            <h2 id="why-heading" className={h2}>
              Why Adinn
            </h2>
            <p className="mt-3 max-w-md text-base leading-relaxed text-ash">{c.whyLead}</p>
          </div>
          <div>
            {stats.length > 0 && (
              <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
                {stats.map((e) => (
                  <div key={e.text}>
                    <dt className="text-[clamp(2rem,1.7rem+1vw,2.5rem)] font-medium leading-none text-ink">{e.value}</dt>
                    <dd className="mt-2 text-base leading-snug text-ash">{factLabel(e.text)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {facts.length > 0 && (
              <ul className={`${stats.length > 0 ? "mt-6 border-t border-line pt-5" : ""} space-y-2 text-base leading-relaxed text-ash`}>
                {facts.map((e) => (
                  <li key={e.text}>{e.text}</li>
                ))}
              </ul>
            )}
            {stats.length > 0 && (
              <p className="mt-5 text-sm text-ash">Figures are as stated by Adinn and have not been independently audited.</p>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}

function Connected({ id }: { id: VerticalId }) {
  const d = serviceDetails.find((x) => x.id === id)!;
  const c = serviceCopy[id];
  const items = d.connects.filter((x) => c.connected[x]);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="connected-heading" className="pb-10 md:pb-16 lg:pb-20">
      <Container>
        <h2 id="connected-heading" className={h2}>
          Works well with
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((x) => (
            <li key={x}>
              <Link
                href={`/verticals/${x}`}
                className="group flex h-full cursor-pointer items-start justify-between gap-4 rounded-2xl border border-line p-5 transition-colors duration-200 hover:border-[#bdbdbd] hover:bg-[#f6f6f6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <span>
                  <span className="block text-lg font-medium text-ink">{nameOf(x)}</span>
                  <span className="mt-1 block text-base leading-snug text-ash">{c.connected[x]}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="mt-0.5 text-brand transition-transform duration-200 group-hover:translate-x-[3px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Work({ id, work }: { id: VerticalId; work: CaseStudy[] }) {
  if (work.length === 0) return null;
  return (
    <section aria-labelledby="work-heading" className="pb-10 md:pb-16 lg:pb-20">
      <Container>
        <h2 id="work-heading" className={h2}>
          Related work
        </h2>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {work.map((c) => (
            <li key={c.id} className="flex flex-col overflow-hidden rounded-2xl border border-line">
              {/* No campaign still or film frame is available (the film host is not serving files), so the client's logo is
                  shown on a plain panel rather than a stock photograph that could pass for the client's work. */}
              <div className="grid aspect-[16/9] place-items-center bg-[#f6f6f6] p-6">
                {c.logo && (
                  <Image
                    src={`/clients/${c.logo.file}.webp`}
                    alt=""
                    width={c.logo.w}
                    height={c.logo.h}
                    sizes="160px"
                    className="max-h-[70%] w-auto max-w-[60%] object-contain"
                  />
                )}
              </div>
              <div className="flex flex-1 flex-col p-5 md:p-6">
                <h3 className="text-xl font-medium text-ink">{c.client}</h3>
                {c.note && <p className="mt-2 text-base leading-relaxed text-ash">{c.note}</p>}
                <div className="mt-5">
                  <FilmDialog
                    src={c.video}
                    client={c.client}
                    className="inline-flex h-11 cursor-pointer items-center rounded-lg border border-ink px-5 text-[15px] font-medium text-ink transition-colors duration-200 hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-6">
          <CtaLink
            href="/work"
            label={`vertical_${id}_work`}
            className="inline-flex cursor-pointer items-center gap-2 py-1 text-base font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            See all work
            <Arrow />
          </CtaLink>
        </p>
      </Container>
    </section>
  );
}

function Enquiry({ id }: { id: VerticalId }) {
  const c = serviceCopy[id];
  return (
    <section aria-labelledby="enquiry-heading" className="pb-10 md:pb-14">
      <Container>
        <div className="flex flex-col gap-6 rounded-2xl bg-ink px-6 py-9 md:flex-row md:items-center md:justify-between md:gap-10 md:px-12 md:py-12">
          <div>
            <h2
              id="enquiry-heading"
              className="text-[clamp(1.5rem,1.2rem+1.3vw,2.25rem)] font-medium leading-[1.15] text-white"
            >
              {c.banner.title}
            </h2>
            <p className="mt-2 text-base text-[#d9dce2]">{c.banner.text}</p>
          </div>
          <CtaLink href={enquiryHref(`service:${id}`)} label={`vertical_${id}_banner`} className={`${btnLight} self-start md:self-auto`}>
            {c.cta}
            <Arrow />
          </CtaLink>
        </div>
      </Container>
    </section>
  );
}

export function ServiceDetail({ id, work }: { id: VerticalId; work: CaseStudy[] }) {
  return (
    <>
      <Hero id={id} />
      <Scope id={id} />
      <Why id={id} />
      <Connected id={id} />
      <Work id={id} work={work} />
      <Enquiry id={id} />
    </>
  );
}
