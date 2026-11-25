"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { CtaLink } from "@/components/cta-link";
import { enquiryHref } from "@/lib/navigation";
import { lockScroll } from "@/lib/scroll-lock";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";
import type { Solution } from "@/lib/solutions";
import { verticals } from "@/lib/verticals";

const serviceName = (id: string) => verticals.find((v) => v.id === id)?.name ?? id;

/**
 * Photography (public/solutions, sources and licences in IMAGE-SOURCES.md). Licensed stock and Wikimedia Commons photographs,
 * used to illustrate each solution. They are not Adinn campaigns.
 */
type Photo = { src: string; alt: string; pos: string; credit: { by: string; licence: string; page: string } };
const pexels = (by: string, page: string) => ({ by, licence: "Pexels License", page });
const commons = (by: string, licence: string, page: string) => ({ by, licence, page });
const P = {
  launch: { src: "/solutions/launch-presenter.webp", alt: "A presenter speaking into a microphone at an indoor event, with the audience in the foreground", pos: "64% 40%", credit: pexels("Matheus Bertelli", "https://www.pexels.com/photo/speaker-presenting-at-indoor-event-with-audience-34774346/") },
  van: { src: "/solutions/expansion-ad-van.webp", alt: "A small promotional vehicle carrying a large advertising board, parked in a town car park", pos: "42% 50%", credit: commons("Andrew Bone", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:2006_Piaggio_Porter_in_Swannery_Car_Park,_Weymouth,_UK_(front)_(33496774444).jpg") },
  townA: { src: "/solutions/expansion-town-manali.webp", alt: "A busy market street lined with shops in an Indian hill town", pos: "50% 60%", credit: pexels("Swapnil Sharma", "https://www.pexels.com/photo/bustling-street-market-scene-in-manali-india-28738431/") },
  townB: { src: "/solutions/expansion-town-street.webp", alt: "A narrow town street with shops on both sides", pos: "40% 55%", credit: pexels("Yogendra Singh", "https://www.pexels.com/photo/people-walking-on-street-3444542/") },
  townC: { src: "/solutions/expansion-town-market.webp", alt: "People walking through a crowded market street in Amritsar", pos: "50% 50%", credit: pexels("Peter Chirkov", "https://www.pexels.com/photo/people-walking-in-the-market-10172978/") },
  lead: { src: "/solutions/lead-conversation.webp", alt: "A sales representative talking a visitor through a product at a showroom", pos: "42% 35%", credit: pexels("Antoni Shkraba", "https://www.pexels.com/photo/photo-of-a-salesman-talking-to-a-customer-7144226/") },
  retail: { src: "/solutions/retail-storefront.webp", alt: "A clean modern storefront with glass doors and a small sign", pos: "45% 50%", credit: pexels("YIMING TANG", "https://www.pexels.com/photo/35254056/") },
  billboard: { src: "/solutions/awareness-billboard.webp", alt: "A roadside billboard beside a divided road in Bangalore", pos: "74% 40%", credit: commons("T. R. Shankar Raman", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Bangalore_billboard_hoarding_IMG20180910111927.jpg") },
  wall: { src: "/solutions/awareness-wall.webp", alt: "A hand-painted advertisement on a roadside wall in India", pos: "40% 45%", credit: commons("McKay Savage", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:India_-_Walls_-_P_James_Magic_Show_Ad_(4010474653).jpg") },
  truck: { src: "/solutions/awareness-truck.webp", alt: "A truck with a large printed advertisement on its side, on a city street", pos: "55% 55%", credit: commons("GT1976", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:2017-09-14_(102)_MAN_TGL_in_Vienna.jpg") },
} satisfies Record<string, Photo>;

const licenceUrl: Record<string, string> = {
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "Pexels License": "https://www.pexels.com/license/",
};

function Credit({ p }: { p: Photo }) {
  return (
    <>
      <a href={p.credit.page} target="_blank" rel="noopener noreferrer">
        Photo
      </a>
      : {p.credit.by},{" "}
      <a href={licenceUrl[p.credit.licence]} target="_blank" rel="noopener noreferrer">
        {p.credit.licence}
      </a>
    </>
  );
}

/** The photograph shown in each solution's popup (the same one its card uses). */
const popupPhoto: Record<string, Photo> = {
  "brand-launch": P.launch,
  "market-expansion": P.van,
  "lead-generation": P.lead,
  "retail-footfall": P.retail,
  "brand-awareness": P.billboard,
};

function Pic({ p, sizes, className = "" }: { p: Photo; sizes: string; className?: string }) {
  return (
    <span className={`sx-pic ${className}`}>
      <Image src={p.src} alt={p.alt} fill sizes={sizes} style={{ objectPosition: p.pos }} />
    </span>
  );
}

function Arrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" className="sx-arrow">
      <path d="M4.5 11.5l7-7M6 4.5h5.5V10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------------------------------------------------------------- card artwork ---------------------------------------------------------------- */

function ExpansionArt() {
  return (
    <span className="sx-orbit" aria-hidden="true">
      <svg viewBox="0 0 400 220" preserveAspectRatio="none" className="sx-orbit-lines">
        <path d="M10 210 C 60 70, 340 70, 390 210" />
        <path d="M200 70 C 140 110, 90 130, 70 160" />
        <path d="M200 70 L 200 175" />
        <path d="M200 70 C 260 110, 310 130, 330 160" />
      </svg>
      <Pic p={P.van} sizes="140px" className="sx-dot sx-dot-hub" />
      <Pic p={P.townA} sizes="110px" className="sx-dot sx-dot-l" />
      <Pic p={P.townB} sizes="110px" className="sx-dot sx-dot-m" />
      <Pic p={P.townC} sizes="110px" className="sx-dot sx-dot-r" />
    </span>
  );
}

function EnquirySheet() {
  // Decorative preview of an enquiry sheet: not a form, nothing focusable.
  return (
    <span className="sx-sheet" aria-hidden="true">
      <span className="sx-sheet-title">Enquiry</span>
      {["Name", "Business", "Contact"].map((f) => (
        <span key={f} className="sx-sheet-field">
          <span>{f}</span>
          <i />
        </span>
      ))}
      <span className="sx-sheet-send">Send</span>
    </span>
  );
}

function Waves() {
  // Layered sage hills with fine contour lines: lightweight static SVG.
  const ridges = [
    { y: 120, a: 40, fill: "#eef3ea" },
    { y: 190, a: 46, fill: "#dbe7d4" },
    { y: 265, a: 52, fill: "#b9d1b0" },
    { y: 345, a: 56, fill: "#8fb488" },
    { y: 425, a: 50, fill: "#5f9562" },
    { y: 500, a: 44, fill: "#3f7647" },
  ];
  const ridge = (y: number, a: number, k: number) =>
    `M0 ${y} C 90 ${y - a}, 170 ${y + a * 0.6}, 260 ${y - a * 0.3} S 380 ${y - a * (0.4 + k * 0.1)}, 420 ${y - a * 0.2} V 600 H 0 Z`;
  return (
    <svg className="sx-waves" viewBox="0 0 420 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {ridges.map((r, i) => (
        <g key={i}>
          <path d={ridge(r.y, r.a, i)} fill={r.fill} />
          {Array.from({ length: 6 }, (_, j) => (
            <path key={j} d={ridge(r.y + 8 + j * 9, r.a * (1 - j * 0.08), i)} className="sx-contour" />
          ))}
        </g>
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------------- the section ---------------------------------------------------------------- */

/**
 * "Solutions built around your business needs" (styles `.sx-*` in globals.css, scoped to this section).
 *
 * Each card is a plain container with one click handler; its only interactive child is the real "View solution" <button>, so a
 * click anywhere on the card and a click or key press on the button both reach the same handler once (no nested controls).
 * One native modal <dialog> is shared by all five solutions and filled from the selected solution's data. Page scrolling is
 * paused through the site's Lenis instance and the page is held at exactly the same position.
 */
export function SolutionCards({ solutions }: { solutions: Solution[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const unlock = useRef<((restore?: boolean) => void) | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  /* Scroll-scrubbed parallax in both directions (scrolling back plays it in reverse). Each card tilts up out of the page like a
     panel being lifted: it starts leaning back, slid towards its own side of the grid and lower, then settles flat while the
     text inside lags slightly behind the card and the photograph drifts inside its frame. The heading slides in from the left
     and the intro from the right. Nothing fades: every piece stays opaque and just moves. */
  useGSAP(
    () => {
      const g = grid.current;
      const section = g?.closest<HTMLElement>(".sx-section");
      if (!g || !section) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const small = window.matchMedia("(max-width: 767.98px)").matches;
        const k = small ? 0.5 : 1; // gentler travel on phones
        const scrub = { scrub: 0.8 };

        section.querySelectorAll(".sx-heading, .sx-intro").forEach((el, i) => {
          const dir = i === 0 ? -1 : 1;
          gsap.fromTo(
            el,
            { x: dir * 90 * k, y: 40 * k },
            { x: 0, y: 0, ease: "power2.out", scrollTrigger: { trigger: section, start: "top 92%", end: "top 48%", ...scrub } },
          );
          // leaving: lifts away and drifts back the other way while the section scrolls off the top
          gsap.fromTo(
            el,
            { yPercent: 0, xPercent: 0 },
            { yPercent: -(60 + i * 40), xPercent: -dir * 6, ease: "none", scrollTrigger: { trigger: el, start: "top 22%", end: "top -60%", ...scrub } },
          );
        });

        const gc = g.getBoundingClientRect();
        gsap.utils.toArray<HTMLElement>(".sx-grid > .sx-card, .sx-duo > .sx-card", g).forEach((el) => {
          const r = el.getBoundingClientRect();
          const off = (r.left + r.width / 2 - (gc.left + gc.width / 2)) / gc.width; // -0.5 .. 0.5: which side of the grid
          const dir = Math.abs(off) < 0.12 ? 0 : Math.sign(off);
          gsap.fromTo(
            el,
            { y: 150 * k, x: dir * 70 * k, rotationX: 16, rotationY: dir * -7, scale: 0.95, transformPerspective: 1100, transformOrigin: "50% 100%" },
            { y: 0, x: 0, rotationX: 0, rotationY: 0, scale: 1, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 106%", end: "top 58%", ...scrub } },
          );
          // the text rides a little slower than the card, which gives the card depth
          const text = el.querySelector<HTMLElement>(".sx-text");
          if (text) {
            gsap.fromTo(text, { y: 36 * k }, { y: 0, ease: "none", scrollTrigger: { trigger: el, start: "top 106%", end: "top 40%", ...scrub } });
          }
          // photographs drift inside their frame (object-position), so card clipping and the hover zoom are untouched
          el.querySelectorAll<HTMLImageElement>(".sx-pic img").forEach((img, j) => {
            const x = img.style.objectPosition.split(" ")[0] || "50%";
            const y0 = parseFloat(img.style.objectPosition.split(" ")[1] ?? "50") || 50;
            const d = 16 * (j % 2 ? -1 : 1);
            gsap.fromTo(
              img,
              { objectPosition: `${x} ${y0 - d}%` },
              { objectPosition: `${x} ${y0 + d}%`, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } },
            );
          });
        });
      });
    },
    { scope: grid },
  );

  const byId = Object.fromEntries(solutions.map((s, i) => [s.id, { s, n: i + 1 }]));
  const current = openId ? byId[openId] : null;

  const openFrom = (id: string) => (e: MouseEvent<HTMLElement>) => {
    opener.current = e.currentTarget.querySelector<HTMLButtonElement>(".sx-btn");
    setOpenId(id);
  };

  useEffect(() => {
    const d = dialog.current;
    if (!openId || !d || d.open) return;
    unlock.current = lockScroll();
    d.showModal();
    d.querySelector<HTMLElement>(".sx-dscroll")?.scrollTo(0, 0);
  }, [openId]);

  useEffect(
    () => () => {
      unlock.current?.(false);
      unlock.current = null;
    },
    [],
  );

  const onClose = useCallback(() => {
    unlock.current?.(true);
    unlock.current = null;
    setOpenId(null);
    opener.current?.focus({ preventScroll: true });
  }, []);
  const close = () => dialog.current?.close();

  const card = (id: string, className: string, body: ReactNode, art: ReactNode, buttonLast = false) => {
    const x = byId[id];
    if (!x) return null;
    const button = (
      <button type="button" className="sx-btn" aria-haspopup="dialog">
        View solution <Arrow />
        <span className="sr-only">: {x.s.title}</span>
      </button>
    );
    return (
      <div className={`sx-card ${className}`} onClick={openFrom(id)}>
        <div className="sx-text">
          <h3 className="sx-title">{x.s.title}</h3>
          <p className="sx-summary">{x.s.summary}</p>
          {body}
          {!buttonLast && button}
        </div>
        {art}
        {buttonLast && <div className="sx-foot">{button}</div>}
      </div>
    );
  };

  return (
    <>
      <div className="sx-grid" ref={grid}>
        {card(
          "brand-launch",
          "sx-launch",
          null,
          <Pic p={P.launch} sizes="(min-width: 1024px) 32vw, (min-width: 768px) 46vw, 92vw" className="sx-launch-photo" />,
        )}
        {card("market-expansion", "sx-expansion", null, <ExpansionArt />, true)}
        <div className="sx-duo">
          {card(
            "lead-generation",
            "sx-lead",
            null,
            <span className="sx-lead-art">
              <EnquirySheet />
              <Pic p={P.lead} sizes="(min-width: 1024px) 22vw, (min-width: 768px) 40vw, 80vw" className="sx-lead-photo" />
            </span>,
            true,
          )}
          {card(
            "retail-footfall",
            "sx-retail",
            null,
            <span className="sx-retail-art">
              <Pic p={P.retail} sizes="(min-width: 1024px) 26vw, (min-width: 768px) 44vw, 84vw" className="sx-retail-photo" />
            </span>,
            true,
          )}
        </div>
        {card(
          "brand-awareness",
          "sx-awareness",
          null,
          <span className="sx-aware-art">
            <Waves />
            <Pic p={P.billboard} sizes="(min-width: 1024px) 16vw, 44vw" className="sx-tile sx-tile-1" />
            <Pic p={P.wall} sizes="(min-width: 1024px) 15vw, 40vw" className="sx-tile sx-tile-2" />
            <Pic p={P.truck} sizes="(min-width: 1024px) 16vw, 44vw" className="sx-tile sx-tile-3" />
          </span>,
        )}
      </div>

      <details className="sx-credits">
        <summary>Photo credits</summary>
        <p>Illustrative photographs; they do not show Adinn campaigns.</p>
        <ul>
          {Object.values(P).map((p) => (
            <li key={p.src}>
              {p.alt}. <Credit p={p} />
            </li>
          ))}
        </ul>
      </details>

      <dialog
        ref={dialog}
        className="sx-dialog"
        aria-labelledby="sx-dialog-title"
        data-lenis-prevent=""
        onClose={onClose}
        onKeyDown={(e) => {
          // Keep Tab inside the dialog (a native modal dialog would otherwise let focus leave to the browser's own controls).
          if (e.key !== "Tab") return;
          const items = [...e.currentTarget.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
          if (!items.length) return;
          const first = items[0];
          const last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // the backdrop, outside the panel
        }}
      >
        {current && (
          <div className="sx-dpanel">
            <button type="button" className="sx-close" onClick={close} aria-label="Close">
              <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </button>
            <div className="sx-dscroll">
              <p className="sx-kicker">Business solutions / {String(current.n).padStart(2, "0")}</p>
              <h2 id="sx-dialog-title" className="sx-dtitle">
                {current.s.title}
              </h2>
              <div className="sx-dgrid">
                <div className="sx-dleft">
                  <figure className="sx-dfigure">
                    <Pic p={popupPhoto[current.s.id]} sizes="(min-width: 900px) 560px, 92vw" className="sx-dphoto" />
                    <figcaption className="sx-credit">
                      Illustrative photograph, not an Adinn campaign. <Credit p={popupPhoto[current.s.id]} />
                    </figcaption>
                  </figure>
                  <div className="sx-outcome">
                    <h3 className="sx-olabel">Intended outcome</h3>
                    <p>{current.s.outcome}</p>
                  </div>
                </div>
                <div className="sx-dright">
                  <h3 className="sx-dh">The challenge</h3>
                  <p>{current.s.challenge}</p>
                  <h3 className="sx-dh">Our approach</h3>
                  <p>{current.s.approach}</p>
                  <h3 className="sx-dh">Services combined</h3>
                  <ul className="sx-tags">
                    {current.s.services.map((id) => (
                      <li key={id}>{serviceName(id)}</li>
                    ))}
                  </ul>
                  <hr className="sx-rule" />
                  <CtaLink
                    href={enquiryHref(`solution:${current.s.id}`)}
                    label={`solution_${current.s.id}`}
                    className="sx-cta"
                    onClick={close}
                  >
                    {current.s.cta}
                    <Arrow />
                  </CtaLink>
                </div>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
