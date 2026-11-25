"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { CtaLink } from "@/components/cta-link";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { enquiryHref } from "@/lib/navigation";
import { lockScroll } from "@/lib/scroll-lock";
import type { Solution } from "@/lib/solutions";
import { verticals } from "@/lib/verticals";

const serviceName = (id: string) => verticals.find((v) => v.id === id)?.name ?? id;


/* ---- rearranging (the visitor can drag the cards round like a puzzle, inside this section only) ----
   Desktop is a 3 x 2 board holding four pieces: two small cards, the wide Lead generation + Retail footfall panel and the tall
   Brand awareness card. Only these eight arrangements tile the board without gaps, so a drop always lands on one of them. */
type Piece = "launch" | "expansion" | "duo" | "awareness";
type Lay = { layout: 1 | 2 | 3 | 4; smalls: [Piece, Piece] };
const PIECES: Piece[] = ["launch", "expansion", "duo", "awareness"];
const BOARD: Record<number, string[]> = {
  1: ["s1 s2 t", "w w t"],
  2: ["w w t", "s1 s2 t"],
  3: ["t s1 s2", "t w w"],
  4: ["t w w", "t s1 s2"],
};
const READING: Record<number, string[]> = { 1: ["s1", "s2", "w", "t"], 2: ["w", "s1", "s2", "t"], 3: ["t", "s1", "s2", "w"], 4: ["t", "w", "s1", "s2"] };
const START: Lay = { layout: 1, smalls: ["launch", "expansion"] };
const ALL_LAYS: Lay[] = ([1, 2, 3, 4] as const).flatMap((layout) => [
  { layout, smalls: ["launch", "expansion"] as [Piece, Piece] },
  { layout, smalls: ["expansion", "launch"] as [Piece, Piece] },
]);
const pieceAt = (lay: Lay, role: string): Piece => (role === "s1" ? lay.smalls[0] : role === "s2" ? lay.smalls[1] : role === "w" ? "duo" : "awareness");
const areasOf = (lay: Lay) => BOARD[lay.layout].map((r) => `"${r.split(" ").map((x) => pieceAt(lay, x)).join(" ")}"`).join(" ");
const orderOf = (lay: Lay) => READING[lay.layout].map((r) => pieceAt(lay, r));
const cellsOf = (lay: Lay, piece: Piece) => {
  const out = new Set<number>();
  BOARD[lay.layout].forEach((row, ri) => row.split(" ").forEach((role, ci) => pieceAt(lay, role) === piece && out.add(ri * 3 + ci)));
  return out;
};
const sameLay = (a: Lay, b: Lay) => a.layout === b.layout && a.smalls[0] === b.smalls[0];
const isSmall = (p: Piece) => p === "launch" || p === "expansion";

/** The arrangement after dropping `drag` onto `over`: two small cards swap; otherwise the arrangement that puts `drag` where
    `over` was and moves the fewest other pieces. */
function rearrange(cur: Lay, drag: Piece, over: Piece): Lay {
  if (drag === over) return cur;
  if (isSmall(drag) && isSmall(over)) return { layout: cur.layout, smalls: [cur.smalls[1], cur.smalls[0]] };
  const target = cellsOf(cur, over);
  let best = cur;
  let bestScore = -Infinity;
  for (const c of ALL_LAYS) {
    if (sameLay(c, cur)) continue;
    let overlap = 0;
    cellsOf(c, drag).forEach((x) => target.has(x) && overlap++);
    if (overlap === 0) continue;
    let moved = 0;
    for (const p of PIECES) {
      const a = cellsOf(cur, p);
      const b = cellsOf(c, p);
      if (a.size !== b.size || [...a].some((x) => !b.has(x))) moved++;
    }
    const score = overlap * 10 - moved;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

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
  const [lay, setLay] = useState<Lay>(START);
  const layRef = useRef<Lay>(START);
  useLayoutEffect(() => {
    layRef.current = lay;
  });
  const flip = useRef<Map<string, DOMRect> | null>(null);
  const entranceOff = useRef<(() => void) | null>(null);
  const suppressClick = useRef(false);
  const [note, setNote] = useState("");

  /* Each card flies in from beyond the edge of the screen on its own side (left-hand cards from the left, right-hand cards from the
     right, middle cards alternate) and settles in place. It plays when the card scrolls into view and is put back off-screen when
     it scrolls out again, so it plays again every time the visitor returns to the section. Cards stay fully opaque. */
  useGSAP(
    () => {
      const g = grid.current;
      if (!g) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const cards = gsap.utils.toArray<HTMLElement>(".sx-grid > .sx-card, .sx-grid > .sx-duo", g);
        const gc = g.getBoundingClientRect();
        // measure everything first, before any card is moved
        const plan = cards.map((el, i) => {
          const r = el.getBoundingClientRect();
          const off = (r.left + r.width / 2 - (gc.left + gc.width / 2)) / gc.width;
          const duo = el.classList.contains("sx-duo");
          const dir = duo ? -1 : Math.abs(off) < 0.12 ? (i % 2 ? 1 : -1) : Math.sign(off);
          const dist = (dir > 0 ? window.innerWidth - r.left : r.right) + 60;
          return { el, from: dir * dist, duo };
        });
        const kills: (() => void)[] = [];
        plan.forEach(({ el, from, duo }) => {
          const tween = gsap.fromTo(
            el,
            { x: from },
            { x: 0, duration: 1.25, ease: "power3.out", paused: true, onComplete: () => gsap.set(el, { clearProps: "transform" }) },
          );
          // the wide Lead generation + Retail footfall panel arrives as one piece from the left; once it is nearly in place its two
          // halves also slide in from the left inside it (the panel clips them)
          const inner = duo
            ? gsap.utils.toArray<HTMLElement>(":scope > .sx-card", el).map((c) =>
                gsap.fromTo(
                  c,
                  { xPercent: -105 },
                  { xPercent: 0, duration: 1.1, delay: 0.5, ease: "power3.out", paused: true, onComplete: () => gsap.set(c, { clearProps: "transform" }) },
                ),
              )
            : [];
          // while the page is being put back where it was after a refresh, show the card in place instead of animating it, so the
          // reload is not slowed by a long motion running at the same time
          const play = () => {
            const restoring = document.documentElement.hasAttribute("data-restoring");
            [tween, ...inner].forEach((t) => (restoring ? t.progress(1) : t.restart()));
          };
          const st = ScrollTrigger.create({
            trigger: el,
            start: "top 92%",
            end: "bottom 4%",
            onEnter: play,
            onEnterBack: play,
            onLeave: () => [tween, ...inner].forEach((t) => t.pause(0)),
            onLeaveBack: () => [tween, ...inner].forEach((t) => t.pause(0)),
          });
          kills.push(() => {
            st.kill();
            tween.kill();
            inner.forEach((t) => t.kill());
          });
          // already on screen when this runs (a refresh with the section in view): no entrance
          if (st.isActive) [tween, ...inner].forEach((t) => t.progress(1));
        });
        // once the visitor starts rearranging, the entrance motion is switched off and every card stays where it is
        entranceOff.current = () => {
          kills.forEach((k) => k());
          cards.forEach((c) => {
            gsap.set(c, { clearProps: "transform" });
            c.querySelectorAll<HTMLElement>(":scope > .sx-card").forEach((i) => gsap.set(i, { clearProps: "transform" }));
          });
          entranceOff.current = null;
        };
      });
    },
    { scope: grid },
  );


  // after a rearrangement: slide every card that moved from where it was to where it now is
  useLayoutEffect(() => {
    const before = flip.current;
    flip.current = null;
    const g = grid.current;
    if (!before || !g) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    g.querySelectorAll<HTMLElement>(":scope > [data-piece]").forEach((el) => {
      const b = before.get(el.dataset.piece ?? "");
      if (!b || reduced || el.classList.contains("sx-drag")) return;
      const a = el.getBoundingClientRect();
      const dx = b.left - a.left;
      const dy = b.top - a.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      gsap.fromTo(el, { x: dx, y: dy }, { x: 0, y: 0, duration: 0.8, ease: "power2.inOut", clearProps: "transform", overwrite: true });
    });
    const t = gsap.delayedCall(0.9, () => ScrollTrigger.refresh());
    return () => {
      t.kill();
    };
  }, [lay]);

  // Drag a card across the grid: the other cards make room live, while you are still holding it, so you see where it would land
  // before letting go. The dragged card floats under the pointer (fixed, at its own size, kept inside the grid); the slot it would
  // take is left empty. Mouse and pen drag at once, touch after a short press so ordinary scrolling still works. Alt + arrow keys
  // on a card's button move it with the keyboard.
  useEffect(() => {
    const g = grid.current;
    if (!g) return;
    const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pieceEl = (t: EventTarget | null) => (t as HTMLElement | null)?.closest?.<HTMLElement>(".sx-grid > [data-piece]") ?? null;
    const snapshot = () => {
      const m = new Map<string, DOMRect>();
      g.querySelectorAll<HTMLElement>(":scope > [data-piece]").forEach((el) => m.set(el.dataset.piece ?? "", el.getBoundingClientRect()));
      return m;
    };
    const px = (n: number) => `${n.toFixed(1)}px`;
    const place = (el: HTMLElement, r: { left: number; top: number; width: number; height: number }) => {
      el.style.left = px(r.left);
      el.style.top = px(r.top);
      el.style.width = px(r.width);
      el.style.height = px(r.height);
    };
    const unplace = (el: HTMLElement) => {
      el.classList.remove("sx-drag");
      el.style.left = el.style.top = el.style.width = el.style.height = "";
    };

    type Drag = { el: HTMLElement; piece: Piece; id: number; x0: number; y0: number; gx: number; gy: number; w: number; h: number; touch: boolean; active: boolean; timer: number; swappedAt: number };
    let d: Drag | null = null;

    const activate = () => {
      if (!d || d.active) return;
      d.active = true;
      entranceOff.current?.();
      const r = d.el.getBoundingClientRect();
      d.gx = d.x0 - r.left;
      d.gy = d.y0 - r.top;
      d.w = r.width;
      d.h = r.height;
      g.style.minHeight = px(g.getBoundingClientRect().height); // keep the section from shrinking while a card is out of its slot
      d.el.classList.add("sx-drag");
      place(d.el, r);
      suppressClick.current = true;
      try {
        d.el.setPointerCapture(d.id);
      } catch {}
    };
    const down = (e: PointerEvent) => {
      if (d || (e.pointerType === "mouse" && e.button !== 0)) return;
      const el = pieceEl(e.target);
      if (!el || (e.target as HTMLElement).closest("a") || gsap.isTweening(el)) return;
      const touch = e.pointerType === "touch";
      d = { el, piece: el.dataset.piece as Piece, id: e.pointerId, x0: e.clientX, y0: e.clientY, gx: 0, gy: 0, w: 0, h: 0, touch, active: false, timer: 0, swappedAt: 0 };
      if (touch) d.timer = window.setTimeout(activate, 320);
    };
    const move = (e: PointerEvent) => {
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x0;
      const dy = e.clientY - d.y0;
      if (!d.active) {
        if (d.touch) {
          if (Math.hypot(dx, dy) > 10) {
            window.clearTimeout(d.timer);
            d = null;
          }
          return;
        }
        if (Math.hypot(dx, dy) > 6) activate();
        else return;
      }
      // follow the pointer exactly, kept inside the grid
      const gr = g.getBoundingClientRect();
      const left = Math.min(Math.max(e.clientX - d.gx, gr.left), gr.right - d.w);
      const top = Math.min(Math.max(e.clientY - d.gy, gr.top), gr.bottom - d.h);
      d.el.style.left = px(left);
      d.el.style.top = px(top);
      // over the middle of another card for a moment: that card (and the rest) move aside right now
      if (performance.now() - d.swappedAt < 450) return;
      const over = document.elementsFromPoint(e.clientX, e.clientY).map(pieceEl).find((el) => el && el !== d!.el) ?? null;
      if (!over) return;
      const r = over.getBoundingClientRect();
      const mx = r.width * 0.2;
      const my = r.height * 0.2;
      if (e.clientX < r.left + mx || e.clientX > r.right - mx || e.clientY < r.top + my || e.clientY > r.bottom - my) return;
      const next = rearrange(layRef.current, d.piece, over.dataset.piece as Piece);
      if (sameLay(next, layRef.current)) return;
      d.swappedAt = performance.now();
      flip.current = snapshot();
      setLay(next);
      setNote("Cards rearranged.");
    };
    const end = (e: PointerEvent) => {
      if (!d || e.pointerId !== d.id) return;
      window.clearTimeout(d.timer);
      const cur = d;
      d = null;
      if (!cur.active) return;
      window.setTimeout(() => (suppressClick.current = false), 0);
      const el = cur.el;
      const from = el.getBoundingClientRect();
      // find the slot it belongs in: put it back in the grid, measure, then float it there and let it settle
      unplace(el);
      const slot = el.getBoundingClientRect();
      const done = () => {
        unplace(el);
        g.style.minHeight = "";
        ScrollTrigger.refresh();
      };
      if (reduced()) return done();
      el.classList.add("sx-drag");
      place(el, from);
      gsap.to(el, { left: slot.left, top: slot.top, width: slot.width, height: slot.height, duration: 0.45, ease: "power2.inOut", onComplete: done });
    };
    // no browser image-dragging or text selection while cards are being moved (either would cancel the pointer drag)
    const noNative = (e: Event) => e.preventDefault();
    const noScroll = (e: TouchEvent) => {
      if (d?.active) e.preventDefault();
    };
    const click = (e: Event) => {
      if (suppressClick.current) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    const key = (e: KeyboardEvent) => {
      if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      const el = pieceEl(e.target);
      if (!el) return;
      const order = orderOf(layRef.current);
      const i = order.indexOf(el.dataset.piece as Piece);
      const j = i + (e.key === "ArrowRight" ? 1 : -1);
      if (j < 0 || j >= order.length) return;
      e.preventDefault();
      entranceOff.current?.();
      flip.current = snapshot();
      setLay(rearrange(layRef.current, order[i], order[j]));
      setNote("Cards rearranged.");
    };

    g.addEventListener("pointerdown", down);
    g.addEventListener("pointermove", move);
    g.addEventListener("pointerup", end);
    g.addEventListener("pointercancel", end);
    g.addEventListener("lostpointercapture", end);
    g.addEventListener("dragstart", noNative);
    g.addEventListener("selectstart", noNative);
    g.addEventListener("touchmove", noScroll, { passive: false });
    g.addEventListener("click", click, true);
    g.addEventListener("keydown", key);
    return () => {
      g.removeEventListener("pointerdown", down);
      g.removeEventListener("pointermove", move);
      g.removeEventListener("pointerup", end);
      g.removeEventListener("pointercancel", end);
      g.removeEventListener("lostpointercapture", end);
      g.removeEventListener("dragstart", noNative);
      g.removeEventListener("selectstart", noNative);
      g.removeEventListener("touchmove", noScroll);
      g.removeEventListener("click", click, true);
      g.removeEventListener("keydown", key);
      if (d) window.clearTimeout(d.timer);
    };
  }, []);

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

  const order = orderOf(lay);
  const orderStyle = (p: Piece) => ({ "--o": order.indexOf(p) }) as CSSProperties;
  const card = (id: string, className: string, body: ReactNode, art: ReactNode, buttonLast = false, piece?: Piece) => {
    const x = byId[id];
    if (!x) return null;
    const button = (
      <button type="button" className="sx-btn" aria-haspopup="dialog">
        View solution <Arrow />
        <span className="sr-only">: {x.s.title}</span>
      </button>
    );
    return (
      <div className={`sx-card ${className}`} onClick={openFrom(id)} data-piece={piece} style={piece ? orderStyle(piece) : undefined}>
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
      <div className="sx-grid" ref={grid} style={{ "--areas": areasOf(lay) } as CSSProperties} aria-describedby="sx-reorder-hint">
        {card(
          "brand-launch",
          "sx-launch",
          null,
          <Pic p={P.launch} sizes="(min-width: 1024px) 32vw, (min-width: 768px) 46vw, 92vw" className="sx-launch-photo" />,
          false,
          "launch",
        )}
        {card("market-expansion", "sx-expansion", null, <ExpansionArt />, true, "expansion")}
        <div className="sx-duo" data-piece="duo" style={orderStyle("duo")}>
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
          false,
          "awareness",
        )}
      </div>

      <p id="sx-reorder-hint" className="sr-only">
        Drag a card onto another to swap their places. With the keyboard, press Alt with the left or right arrow on a card button.
      </p>
      <p role="status" className="sr-only">
        {note}
      </p>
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
