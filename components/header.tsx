"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LiquidGlass } from "@/components/liquid-glass";
import { STORY_PATH } from "@/config/story";
import { mainNav } from "@/lib/navigation";

// The header includes Home; the shared main navigation remains unchanged for the footer.
const headerNav = [{ href: "/", label: "Home" }, ...mainNav] as const;
// The links inside the pill, and the separate Contact pill (the last item) after it.
const pillNav = headerNav.slice(0, -1);
const contactNav = headerNav[headerNav.length - 1];

type NavItem = { href: string; label: string };
type Tone = "light" | "dark";

// Every link is its own soft capsule inside the glass pill (no outlines: shape comes from soft inner shading only). Hover/focus change
// nothing but the word, which scales up. The current page is a slightly deeper capsule with a heavier word.
const capsule = "group rounded-full text-sm font-medium aria-[current=page]:font-semibold";
const word =
  "inline-block transition-transform duration-200 ease-out group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100";

const ink: Record<Tone, string> = {
  light: "text-[#141218]",
  dark: "text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.55)]",
};
const pane: Record<Tone, string> = {
  // Small glass droplets on the glass slab: clear, a crisp hairline edge (so they hold on white) with a light line on the top-left.
  // No blur, no fill haze, no shadow. The current page is a slightly brighter droplet.
  light:
    "bg-transparent shadow-[inset_0_0_0_0.75px_rgba(0,0,0,0.07),inset_1.5px_1.5px_0_-0.5px_rgba(255,255,255,0.95)] aria-[current=page]:bg-white/35",
  dark: "bg-transparent shadow-[inset_1px_1px_0_-0.25px_rgba(255,255,255,0.45),inset_-1px_-1px_0_-0.25px_rgba(255,255,255,0.22)] aria-[current=page]:bg-white/15",
};
// Contact is its own glass capsule; when it is the current page its text sits on a slightly deeper tint.
const contactCurrent: Record<Tone, string> = { light: "aria-[current=page]:bg-[rgba(0,0,0,0.06)]", dark: "aria-[current=page]:bg-white/15" };

// How bright is it behind a point on screen (0 black .. 255 white)? Images and canvases (the scroll stories are made of them) are sampled
// at the matching pixel; anything else uses its solid background colour. A section can force the answer with data-header-tone.
//
// Performance: this runs while the page scrolls, so nothing in it may block a frame.
//  - Each image or canvas is reduced to a 32 x 32 luminance thumbnail, built ASYNCHRONOUSLY with createImageBitmap (decoding and
//    shrinking happen off the main thread) and then only looked up. Until a thumbnail is ready the header keeps its current tone.
//  - A canvas (whose content changes as a story plays) is only re-read once scrolling has settled, never mid-scroll, because
//    reading a canvas back from the GPU stalls the page.
//  - Style lookups are cached for the duration of one check.
const THUMB = 32;
let sampler: CanvasRenderingContext2D | null | undefined;
type Thumb = { key: string; at: number; lum: Float32Array; alpha: Uint8Array };
const thumbs = new WeakMap<Element, Thumb>();
const building = new WeakMap<Element, string>(); // element -> key of the thumbnail being built
const PENDING = -1; // a thumbnail is still being built: keep the current tone
let settled = false; // true during the check that runs once scrolling has stopped
let onThumbReady: () => void = () => {};

function buildThumb(el: HTMLImageElement | HTMLCanvasElement, key: string) {
  if (building.get(el) === key || typeof createImageBitmap !== "function") return;
  building.set(el, key);
  const opts: ImageBitmapOptions = { resizeWidth: THUMB, resizeHeight: THUMB, resizeQuality: "low" };
  // An <img> is handed over as its file (from the HTTP cache): Chrome decodes a Blob off the main thread, whereas decoding the
  // element itself can happen on the main thread and stall a frame. A canvas has no file and is read directly (settled only).
  const source: Promise<ImageBitmap> =
    el instanceof HTMLImageElement
      ? fetch(key)
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("unreadable"))))
          .then((b) => createImageBitmap(b, opts))
      : createImageBitmap(el, opts);
  source
    .then((bmp) => {
      if (sampler === undefined) {
        const c = document.createElement("canvas");
        c.width = c.height = THUMB;
        sampler = c.getContext("2d", { willReadFrequently: true });
      }
      if (!sampler) return;
      sampler.clearRect(0, 0, THUMB, THUMB);
      sampler.drawImage(bmp, 0, 0);
      bmp.close();
      const d = sampler.getImageData(0, 0, THUMB, THUMB).data; // 32 x 32 on a CPU canvas: cheap
      const lum = new Float32Array(THUMB * THUMB);
      const alpha = new Uint8Array(THUMB * THUMB);
      for (let i = 0; i < lum.length; i++) {
        lum[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
        alpha[i] = d[i * 4 + 3];
      }
      thumbs.set(el, { key, at: performance.now(), lum, alpha });
      onThumbReady();
    })
    .catch(() => {}) // a cross-origin or broken image cannot be read: it is simply skipped
    .finally(() => {
      if (building.get(el) === key) building.delete(el);
    });
}
let pass: Map<Element, CSSStyleDeclaration> = new Map(); // computed styles, valid for one check only
const style = (el: Element) => {
  let s = pass.get(el);
  if (!s) {
    s = getComputedStyle(el);
    pass.set(el, s);
  }
  return s;
};

// Exact pixel lookup assumes the element is only moved and scaled. A rotated or perspective-projected one (like the screen in the
// digital chapter) would map the point to the wrong pixel.
function axisAligned(el: Element): boolean {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const t = style(n).transform;
    if (!t || t === "none") continue;
    const v = t.slice(t.indexOf("(") + 1, -1).split(",").map(Number);
    const m = t.startsWith("matrix3d") ? { skew: [v[1], v[4]], persp: [v[3], v[7]] } : { skew: [v[1], v[2]], persp: [0, 0] };
    if (m.skew.some((k) => Math.abs(k) > 1e-4) || m.persp.some((k) => Math.abs(k) > 1e-6)) return false;
  }
  return true;
}

/** The element's thumbnail; PENDING while one is being built; null if it cannot be read. Never blocks. */
function thumbOf(el: HTMLImageElement | HTMLCanvasElement, now: number): Thumb | typeof PENDING | null {
  const isImg = el instanceof HTMLImageElement;
  const key = isImg ? el.currentSrc || el.src : `${el.width}x${el.height}`;
  const nw = isImg ? el.naturalWidth : el.width;
  const nh = isImg ? el.naturalHeight : el.height;
  if (!nw || !nh || (isImg && !el.complete)) return null;
  const cached = thumbs.get(el);
  const fresh = cached && cached.key === key;
  if (isImg) {
    if (fresh) return cached;
    buildThumb(el, key);
    return PENDING;
  }
  // canvas: while scrolling use the last reading (any age); refresh it only once scrolling has settled
  if (settled && (!fresh || now - cached.at > 250)) buildThumb(el, key);
  return fresh ? cached : PENDING;
}

function pixelLuminance(el: HTMLImageElement | HTMLCanvasElement, x: number, y: number, now: number): number | null {
  const box = el.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  // exact lookup when the element is only moved/scaled; otherwise (rotated or projected) use its middle as a fair stand-in
  const exact = axisAligned(el);
  const u = exact ? (x - box.left) / box.width : 0.5;
  const v = exact ? (y - box.top) / box.height : 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  const t = thumbOf(el, now);
  if (t === PENDING) return PENDING;
  if (!t) return null;
  // average a 3 x 3 neighbourhood of the thumbnail
  const cx = Math.min(THUMB - 1, Math.floor(u * THUMB));
  const cy = Math.min(THUMB - 1, Math.floor(v * THUMB));
  let sum = 0;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = cx + dx;
      const py = cy + dy;
      if (px < 0 || py < 0 || px >= THUMB || py >= THUMB) continue;
      const i = py * THUMB + px;
      if (t.alpha[i] < 128) continue;
      sum += t.lum[i];
      n++;
    }
  }
  return n >= 5 ? sum / n : null; // mostly transparent: look through to what is below
}

const shown = (el: Element) => {
  // a layer that is faded out (itself or through a parent) is not what the eye sees
  let o = 1;
  for (let n: Element | null = el; n && o > 0.5; n = n.parentElement) o *= Number(style(n).opacity);
  return o > 0.5;
};

function lumAt(x: number, y: number, header: Element | null, now: number): number {
  for (const el of document.elementsFromPoint(x, y)) {
    if (header?.contains(el)) continue;
    const forced = el.closest<HTMLElement>("[data-header-tone]");
    if (forced) return forced.dataset.headerTone === "dark" ? 0 : 255;
    if (!shown(el)) continue;
    if (el instanceof HTMLImageElement || el instanceof HTMLCanvasElement) {
      const l = pixelLuminance(el, x, y, now);
      if (l !== null) return l;
    }
    const m = style(el).backgroundColor.match(/[\d.]+/g);
    if (!m) continue;
    const [r, g, b, a = 1] = m.map(Number);
    if (a < 0.5) continue;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return 255;
}

export function Header() {
  const pathname = usePathname();
  // The menu is "open" only for the page it was opened on, so navigating closes it.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>("a")?.focus();
  }, [open]);

  // Each glass part (and the logo) looks at what is behind it, on scroll and resize, so glass, text and logo stay legible.
  const headerRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const contactRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [tones, setTones] = useState<Record<"logo" | "pill" | "contact" | "menu", Tone>>({
    logo: "light",
    pill: "light",
    contact: "light",
    menu: "light",
  });

  useEffect(() => {
    const header = headerRef.current;
    let frame = 0;
    let trailing = 0;
    let last = 0;
    let first = true; // the first check after mounting or a page change always applies its result
    const cur: Record<"logo" | "pill" | "contact" | "menu", Tone> = { logo: "light", pill: "light", contact: "light", menu: "light" };
    const probe = (el: HTMLElement | null, was: Tone, now: number): Tone | null => {
      const box = el?.getBoundingClientRect();
      if (!box || !box.width) return null;
      // a small grid across the element (3 x 2), so a backdrop that is half dark and half light averages out
      const pts = [0.2, 0.5, 0.8].flatMap((fx) =>
        [0.35, 0.65].map((fy) => lumAt(box.left + box.width * fx, box.top + box.height * fy, header, now)),
      );
      if (pts.includes(PENDING)) return null; // a thumbnail is still being built: keep the current tone for now
      const avg = pts.reduce((a, b) => a + b, 0) / pts.length;
      // hysteresis: switch to dark below 120, back to light above 150, so it does not flicker around the middle
      return was === "dark" ? (avg > 150 ? "light" : "dark") : avg < 120 ? "dark" : "light";
    };
    const check = () => {
      frame = 0;
      const now = performance.now();
      last = now;
      pass = new Map();
      const next = {
        logo: probe(logoRef.current, cur.logo, now) ?? cur.logo,
        pill: probe(pillRef.current, cur.pill, now) ?? cur.pill,
        contact: probe(contactRef.current, cur.contact, now) ?? cur.contact,
        menu: probe(menuRef.current, cur.menu, now) ?? cur.menu,
      };
      pass = new Map();
      const same = next.logo === cur.logo && next.pill === cur.pill && next.contact === cur.contact && next.menu === cur.menu;
      if (same && !first) return;
      first = false;
      Object.assign(cur, next);
      setTones({ ...next });
    };
    // The check once scrolling has settled is also the only one allowed to refresh story canvases.
    const settledCheck = () => {
      settled = true;
      check();
      settled = false;
    };
    // At most one check every 120 ms while scrolling, and always one more once scrolling settles.
    const schedule = () => {
      window.clearTimeout(trailing);
      trailing = window.setTimeout(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(settledCheck);
      }, 140);
      if (frame || performance.now() - last < 120) return;
      frame = requestAnimationFrame(check);
    };
    // a thumbnail finished building in the background: look again (once per frame at most)
    onThumbReady = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    settledCheck();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      onThumbReady = () => {};
      cancelAnimationFrame(frame);
      window.clearTimeout(trailing);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);

  // Only real pages are ever "current". Anchor links (/#solutions, /#services) never match a pathname, so they are not marked.
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // Clicking an anchor link whose hash is already in the URL does not scroll by itself: do it explicitly (scroll-margin-top clears the header).
  const handleClick = (item: NavItem, after?: () => void) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    const [path, hash] = item.href.split("#");
    if (hash && pathname === (path || "/") && window.location.hash === `#${hash}`) {
      e.preventDefault();
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    after?.();
  };

  const navLink = (item: NavItem, className: string, after?: () => void, wordClass = "") => (
    <Link
      href={item.href}
      onClick={handleClick(item, after)}
      aria-current={isActive(item.href) ? "page" : undefined}
      className={`${capsule} ${className}`}
    >
      <span className={`${word} ${wordClass}`}>{item.label}</span>
    </Link>
  );

  const logoDark = tones.logo === "dark";

  // The full-screen scroll stories (on the Explore Adinn page, config/story.ts STORY_PATH) pin themselves below the header, using its
  // measured height, so an in-flow header leaves a plain page-coloured strip above them. On that page (and on the homepage, as
  // before) the header therefore takes no layout height (the stories measure 0 and run to the top of the screen, behind the
  // glass), and an invisible spacer keeps the top spacing unchanged. Every other page keeps the normal in-flow header.
  const floating = pathname === "/" || pathname === STORY_PATH;

  return (
    <>
    <header
      ref={headerRef}
      data-float={floating ? "" : undefined}
      className={`sticky top-0 z-40 ${floating ? "h-0" : ""}`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpenFor(null);
          buttonRef.current?.focus();
        }
      }}
    >
      <div className={floating ? "absolute inset-x-0 top-0" : undefined}>
      {/* Desktop: logo, nav pill and Contact pill form ONE group, centred as a whole. Mobile: logo left, menu button right. The bar itself
          never catches clicks (it is transparent); only the logo, glass parts and menu do. */}
      <div className="pointer-events-none mx-auto flex h-[4.5rem] max-w-[96rem] items-center justify-between px-5 sm:px-8 lg:justify-center lg:gap-5">
        <div ref={logoRef} className="pointer-events-auto shrink-0">
          <Link href="/" className="block rounded-sm" aria-label="ADINN Advertising Services Ltd., home">
            {/* Both versions are always loaded; the one that suits the backdrop is shown (an instant swap, no cross-fade). */}
            <span className="relative block h-8" style={{ aspectRatio: "516 / 201" }}>
              <Image
                src="/Adinn.png"
                alt=""
                width={516}
                height={201}
                priority
                className={`absolute inset-0 h-full w-full ${logoDark ? "invisible" : ""}`}
              />
              <Image
                src="/Adinn-dark-bg.png"
                alt=""
                width={516}
                height={201}
                priority
                className={`absolute inset-0 h-full w-full ${logoDark ? "" : "invisible"}`}
              />
            </span>
          </Link>
        </div>

        <nav aria-label="Main" className="pointer-events-auto hidden items-center gap-5 lg:flex">
          <LiquidGlass ref={pillRef} tone={tones.pill} className="rounded-full px-3.5 py-[9px]">
            <ul className="flex items-center gap-2.5">
              {pillNav.map((item) => (
                <li key={item.href}>
                  {navLink(item, `inline-flex h-9 items-center px-4 ${ink[tones.pill]} ${pane[tones.pill]}`)}
                </li>
              ))}
            </ul>
          </LiquidGlass>
          <LiquidGlass ref={contactRef} tone={tones.contact} className="rounded-full">
            {navLink(
              contactNav,
              `button-pill ${ink[tones.contact]} ${contactCurrent[tones.contact]}`,
            )}
          </LiquidGlass>
        </nav>

        <LiquidGlass ref={menuRef} tone={tones.menu} className="pointer-events-auto -mr-2 rounded-full lg:hidden">
          <button
            ref={buttonRef}
            type="button"
            className={`button-pill ${ink[tones.menu]}`}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpenFor(open ? null : pathname)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </LiquidGlass>
      </div>

      <div id="mobile-menu" ref={panelRef} className={open ? "pointer-events-auto px-3 pb-3 sm:px-6 lg:hidden" : "hidden"}>
        <LiquidGlass tone={tones.menu} className="mx-auto max-w-[96rem] rounded-3xl p-3">
          <nav aria-label="Main (mobile)">
            <ul className="space-y-2">
              {headerNav.map((item) => (
                <li key={item.href}>
                  {navLink(
                    item,
                    `flex min-h-12 items-center px-5 text-[0.9375rem] ${ink[tones.menu]} ${pane[tones.menu]}`,
                    () => setOpenFor(null),
                    "origin-left",
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </LiquidGlass>
      </div>
      </div>
    </header>
    {floating && <div aria-hidden="true" className="h-[4.5rem]" />}
    </>
  );
}
