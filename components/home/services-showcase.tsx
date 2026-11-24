"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { KeyboardEvent, ReactNode } from "react";
import { CtaLink } from "@/components/cta-link";
import SplitText from "@/components/motion/split-text";
import { gsap } from "@/lib/gsap";

export type ShowcaseItem = {
  id: string;
  label: string;
  hero: string;
  heading: string;
  body: string;
  care: string[];
  /** "Roadshows, Wall Advertising and Digital Marketing." */
  works: string;
  connection: string;
  discuss: { label: string; href: string };
  about: { label: string; href: string };
  image: string;
  alt: string;
  /** object-position for the photograph */
  pos: string;
};

/* One outline icon set (24px grid, 1.6px stroke, round joins), drawn for these eight services. */
const icon: Record<string, ReactNode> = {
  outdoor: (
    <>
      <rect x="3" y="4" width="18" height="10" rx="1.2" />
      <path d="M9 14v6M15 14v6M7 20h10M6 4V2.8M12 4V2.8M18 4V2.8" />
    </>
  ),
  roadshows: (
    <>
      <rect x="2.5" y="6" width="19" height="10.5" rx="2" />
      <path d="M2.5 11h19M7.5 6v5M12 6v5M16.5 6v5" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17" cy="18" r="1.6" />
    </>
  ),
  events: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 16.5h.01M12 16.5h.01" strokeWidth="2.2" />
    </>
  ),
  signage: (
    <>
      <path d="M3.5 9.5 5 4h14l1.5 5.5" />
      <path d="M3.5 9.5a2.1 2.1 0 0 0 4.2 0 2.1 2.1 0 0 0 4.3 0 2.1 2.1 0 0 0 4.2 0 2.1 2.1 0 0 0 4.3 0" />
      <path d="M5 11.6V20h14v-8.4M10 20v-5h4v5" />
    </>
  ),
  fixtures: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1" />
      <path d="M5 8.5h14M5 14h14M5 21v1.5M19 21v1.5" />
    </>
  ),
  printing: (
    <>
      <path d="M7 8V3.5h10V8" />
      <rect x="3" y="8" width="18" height="8.5" rx="2" />
      <path d="M7 13.5h10V21H7z" />
      <path d="M17.5 11h.01" strokeWidth="2.2" />
    </>
  ),
  wall: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19" />
    </>
  ),
  digital: (
    <>
      <rect x="4.5" y="5" width="15" height="10.5" rx="1.5" />
      <path d="M2.5 19h19l-1.5-3.5H4z" />
    </>
  ),
};

function Arrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" className="es-arrow">
      <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The one button used by every service: same height, padding, type, arrow and gap; only the tone differs. */
function EsButton({ href, label, track, tone }: { href: string; label: string; track: string; tone: "primary" | "secondary" }) {
  return (
    <CtaLink href={href} label={track} className={`es-btn es-btn-${tone}`}>
      {label}
      <Arrow />
    </CtaLink>
  );
}

/** Resolves true when the image is loaded and decoded (so it can move in without a blank frame), false if it failed. */
function ready(img: HTMLImageElement | null): Promise<boolean> {
  if (!img) return Promise.resolve(false);
  const loaded =
    img.complete && img.naturalWidth > 0
      ? Promise.resolve()
      : new Promise<void>((res) => {
          img.addEventListener("load", () => res(), { once: true });
          img.addEventListener("error", () => res(), { once: true });
        });
  return loaded.then(() =>
    img.naturalWidth > 0
      ? img.decode().then(
          () => true,
          () => true,
        )
      : false,
  );
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const PUSH = 0.72; // s, the image push and the highlight move
const OUT = 0.2; // s, outgoing text lifts and fades
const SWAP = 0.22; // s, the content is replaced here (once)

/**
 * "Eight connected services" (styles `.es-*` in globals.css, scoped to this section).
 *
 * One transition controller drives every change of service:
 *  - The destination photograph is loaded and decoded first. Then, on one GSAP timeline, the two photographs move together by
 *    exactly one container width (xPercent 100), edges touching: a later service enters from the right, an earlier one from the
 *    left. No fading.
 *  - At the same moment one shared frosted highlight travels from the old tab to the new tab's measured bounds.
 *  - The outgoing text lifts and fades; the content is replaced once; the new headings run the SplitText "rise" (mounted at that
 *    point, keyed by the service id) and the other groups rise in with a short stagger.
 *  - Only one timeline runs. A choice made during a transition is remembered (only the latest one); when the running transition
 *    finishes, the section goes straight to it. Choosing the service already on screen does nothing.
 * All cards share one grid cell on desktop, so the card never changes height. Reduced motion: everything is placed at once.
 */
export function ServicesShowcase({ items }: { items: ShowcaseItem[] }) {
  const [selected, setSelected] = useState(0); // the tab marked selected (the destination of the running transition)
  const [shown, setShown] = useState(0); // the content and photograph on screen
  const [animateText, setAnimateText] = useState(false); // SplitText only after the first change (the first view is plain text)
  const root = useRef<HTMLElement>(null);
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabList = useRef<HTMLDivElement>(null);
  const hl = useRef<HTMLSpanElement>(null);
  const ctl = useRef({ shown: 0, target: 0, busy: false, pending: null as number | null, tl: null as gsap.core.Timeline | null });

  /** Puts the highlight on tab k: animated (with the push) or at once. */
  const placeHighlight = useCallback((k: number, animate: boolean) => {
    const el = hl.current;
    const t = tabs.current[k];
    const list = tabList.current;
    if (!el || !t || !list) return;
    const box = { x: t.offsetLeft - list.scrollLeft, y: t.offsetTop, width: t.offsetWidth, height: t.offsetHeight };
    gsap.killTweensOf(el);
    if (animate) gsap.to(el, { ...box, duration: PUSH * 0.85, ease: "power2.inOut" });
    else gsap.set(el, box);
    list.dataset.hl = ""; // from now on the shared highlight (not the CSS fallback) marks the selected tab
  }, []);

  // Place the highlight once mounted, after fonts load and whenever the tab row changes size (wrapping, resizing). A resize
  // during a move ends it at the new bounds, so nothing is left stranded.
  useLayoutEffect(() => {
    const list = tabList.current;
    if (!list) return;
    const put = () => placeHighlight(ctl.current.target, false);
    put();
    let alive = true;
    void document.fonts?.ready.then(() => alive && put());
    const ro = new ResizeObserver(put);
    ro.observe(list);
    list.addEventListener("scroll", put, { passive: true });
    return () => {
      alive = false;
      ro.disconnect();
      list.removeEventListener("scroll", put);
    };
  }, [placeHighlight]);

  // Warm the other photographs once the section is near, so later pushes start without waiting.
  useEffect(() => {
    const first = imgs.current[0];
    if (!first) return;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        io.disconnect();
        imgs.current.forEach((img) => void ready(img));
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(first);
    return () => io.disconnect();
  }, []);

  // Leaving the page mid-transition: stop the timeline and clear inline styles it set.
  useEffect(
    () => () => {
      const c = ctl.current;
      c.tl?.kill();
      gsap.set(imgs.current.filter(Boolean), { clearProps: "transform,visibility" });
    },
    [],
  );

  const runNext = useRef<(k: number) => void>(() => {}); // lets a finished transition start the queued one
  const run = useCallback(
    async (k: number) => {
      const c = ctl.current;
      c.busy = true;
      c.target = k;
      const from = c.shown;
      const incoming = imgs.current[k];
      const outgoing = imgs.current[from];
      const ok = await ready(incoming);

      const next = () => {
        c.busy = false;
        c.tl = null;
        const p = c.pending;
        c.pending = null;
        if (p !== null && p !== c.shown) runNext.current(p);
      };

      if (!ok || !incoming || !outgoing) {
        // the photograph could not be loaded: stay on the complete current service
        c.target = c.shown;
        setSelected(c.shown);
        placeHighlight(c.shown, !reducedMotion());
        next();
        return;
      }

      if (reducedMotion()) {
        flushSync(() => {
          setSelected(k);
          setShown(k);
        });
        c.shown = k;
        placeHighlight(k, false);
        next();
        return;
      }

      const dir = k > from ? 1 : -1;
      const scope = root.current!;
      const outgoingText = [...scope.querySelectorAll<HTMLElement>(".es-hero.is-on, .es-panel.is-on .es-heading, .es-panel.is-on .es-g")];
      gsap.killTweensOf(outgoingText);
      flushSync(() => setSelected(k));
      placeHighlight(k, true);

      // both photographs visible, the incoming one waiting just outside the edge it enters from
      gsap.set(outgoing, { visibility: "visible", xPercent: 0 });
      gsap.set(incoming, { visibility: "visible", xPercent: dir * 100 });

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set([incoming, outgoing], { clearProps: "transform,visibility" });
          next();
        },
      });
      c.tl = tl;
      // one tween moves both photographs, so their edges stay together the whole way
      tl.to([outgoing, incoming], { xPercent: `-=${dir * 100}`, duration: PUSH, ease: "power2.inOut" }, 0);
      tl.to(outgoingText, { y: -10, opacity: 0, duration: OUT, ease: "power1.in" }, 0);
      tl.call(
        () => {
          // replace the content once; the new headings mount with SplitText and rise on their own
          flushSync(() => {
            setAnimateText(true);
            setShown(k);
          });
          c.shown = k;
          gsap.set(outgoingText, { clearProps: "transform,opacity" });
          const groups = [...scope.querySelectorAll<HTMLElement>(".es-panel.is-on .es-g")];
          tl.fromTo(
            groups,
            { y: 10, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.42, ease: "power2.out", stagger: 0.05, clearProps: "transform,opacity" },
            SWAP + 0.14,
          );
        },
        undefined,
        SWAP,
      );
    },
    [placeHighlight],
  );

  useEffect(() => {
    runNext.current = (k: number) => void run(k);
  }, [run]);

  const choose = useCallback(
    (k: number) => {
      const c = ctl.current;
      if (c.busy) {
        // keep only the latest request; asking for the service already being shown cancels it
        c.pending = k === c.target ? null : k;
        return;
      }
      if (k === c.shown) return;
      void run(k);
    },
    [run],
  );

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = items.length;
    const k = Number(e.currentTarget.dataset.k);
    const to =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? (k + 1) % n
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (k - 1 + n) % n
      : e.key === "Home" ? 0
      : e.key === "End" ? n - 1
      : -1;
    if (to < 0) return;
    e.preventDefault();
    tabs.current[to]?.focus();
    choose(to);
  };

  return (
    <section ref={root} id="services" aria-labelledby="services-heading" className="es">
      <div className="es-bg" aria-hidden="true">
        {items.map((x, k) => (
          <Image
            key={x.id}
            ref={(el) => {
              imgs.current[k] = el;
            }}
            src={x.image}
            alt=""
            fill
            sizes="100vw"
            className="es-photo"
            data-on={k === shown ? "" : undefined}
            style={{ objectPosition: x.pos }}
          />
        ))}
        <span className="es-wash" />
      </div>

      <div className="es-inner">
        <h2 id="services-heading" className="es-eyebrow">
          Eight connected services
        </h2>
        <div className="es-heroes">
          {items.map((x, k) =>
            k === shown && animateText ? (
              <SplitText
                key={x.id}
                text={x.hero}
                tag="p"
                className="es-hero is-on"
                effect="rise"
                splitType="words"
                delay={25}
                duration={0.5}
                staggerFrom="start"
                trigger="load"
                hoverEffect="none"
                loop={false}
                mask
                textAlign="left"
              />
            ) : (
              <p key={x.id} className={`es-hero ${k === shown ? "is-on" : ""}`} aria-hidden={k === shown ? undefined : true}>
                {x.hero}
              </p>
            ),
          )}
        </div>

        <div ref={tabList} className="es-tabs" role="tablist" aria-label="Services">
          <span ref={hl} className="es-hl" aria-hidden="true" />
          {items.map((x, k) => (
            <button
              key={x.id}
              ref={(el) => {
                tabs.current[k] = el;
              }}
              type="button"
              role="tab"
              data-k={k}
              id={`es-tab-${x.id}`}
              aria-selected={k === selected}
              aria-controls={`es-panel-${x.id}`}
              tabIndex={k === selected ? 0 : -1}
              className="es-tab"
              onClick={() => choose(k)}
              onKeyDown={onKey}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="es-icon">
                {icon[x.id]}
              </svg>
              <span className="es-tablabel">{x.label}</span>
            </button>
          ))}
        </div>

        <div className="es-frame">
          <div className="es-card">
            {items.map((x, k) => {
              const on = k === shown;
              return (
                <div
                  key={x.id}
                  id={`es-panel-${x.id}`}
                  role="tabpanel"
                  aria-labelledby={`es-tab-${x.id}`}
                  aria-hidden={on ? undefined : true}
                  inert={!on}
                  className={`es-panel ${on ? "is-on" : ""}`}
                >
                  <div className="es-col">
                    <p className="es-label es-g">{x.label}</p>
                    {on && animateText ? (
                      <SplitText
                        key={x.id}
                        text={x.heading}
                        tag="h3"
                        className="es-heading"
                        effect="rise"
                        splitType="words"
                        delay={25}
                        duration={0.5}
                        staggerFrom="start"
                        trigger="load"
                        hoverEffect="none"
                        loop={false}
                        mask
                        textAlign="left"
                      />
                    ) : (
                      <h3 className="es-heading">{x.heading}</h3>
                    )}
                    <p className="es-body es-g">{x.body}</p>
                    <div className="es-g">
                      <h4 className="es-sub">What we take care of</h4>
                      <ul className="es-care">
                        {x.care.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="es-col es-col-side">
                    <div className="es-g">
                      <h4 className="es-sub es-sub-first">Works well with</h4>
                      <p className="es-works">{x.works}</p>
                    </div>
                    <p className="es-body es-g">{x.connection}</p>
                    <div className="es-actions es-g">
                      <EsButton href={x.discuss.href} label={x.discuss.label} track={`service_${x.id}`} tone="primary" />
                      <EsButton href={x.about.href} label={x.about.label} track={`service_page_${x.id}`} tone="secondary" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
