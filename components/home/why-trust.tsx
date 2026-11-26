"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { gsap } from "@/lib/gsap";

/**
 * "Why trust Adinn": five photographs on one continuous cylinder that turns slowly, can be dragged (with short momentum) and
 * stepped with the arrow keys. Styles: `.wt-*` in globals.css.
 *
 * Geometry: every panel has the same physical size. A single position `p` (in panels) says how far the cylinder has turned;
 * each panel's place on the arc (its slot, -5..5) follows from `p`, and from the slot its angle, x, depth and visibility. The
 * centre slot faces the viewer and is nearest; panels turn and recede towards both edges, and perspective makes them smaller.
 * Two copies of the five panels run round the cylinder so it loops with no reset; panels fade only far out at the edges, where
 * they are nearly edge-on. The second copy is hidden from assistive technology and has nothing focusable.
 *
 * Motion runs on GSAP's ticker (the site's one animation-frame source) and only while the section is on screen and the tab is
 * visible. Automatic turning pauses on hover, focus, drag and the Pause control; reduced motion disables it and momentum.
 * The photographs are illustrative: they do not show Adinn's staff, facilities or completed projects.
 */
const panels = [
  { label: "24+ years of experience", text: "Experience across outdoor, events, retail and digital.", src: "/trust/card-1.webp", pos: "50% 50%" },
  { label: "Reach across cities and towns", text: "Campaigns coordinated through teams in four cities.", src: "/trust/card-2.webp", pos: "50% 50%" },
  { label: "In-house production", text: "Signage, fixtures, printing and event fabrication.", src: "/trust/card-3.webp", pos: "50% 50%" },
  { label: "Eight connected services", text: "One brief, with the right services working together.", src: "/trust/card-4.webp", pos: "50% 50%" },
  { label: "On-ground execution", text: "Teams to install, activate and record delivery.", src: "/trust/card-5.webp", pos: "50% 50%" },
];

/** The content block of a card: heading and one supporting sentence, then the arrow in its own row at the bottom right. */
function CardBody({ label, text }: { label: string; text: string }) {
  return (
    <>
      <span className="wt-body">
        <span className="wt-title">{label}</span>
        <span className="wt-text">{text}</span>
      </span>
      <Arrow />
    </>
  );
}

function Arrow() {
  return (
    <svg className="wt-arrow" aria-hidden="true" viewBox="0 0 24 24" width="28" height="28">
      <path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const CARD: CSSProperties = { position: "relative", height: "var(--h)", overflow: "visible", background: "none", borderRadius: 0 };

/**
 * Paints one card into a canvas as a gently wrapped surface with a fixed corner radius. It is one flat bitmap, so turning it
 * round the gallery's ring never bends or sharpens the corners.
 */
function paintCard(cv: HTMLCanvasElement, img: HTMLImageElement, pos: string, g: Geo) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.round(g.w * dpr);
  const H = Math.round(g.h * dpr);
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  const ctx = cv.getContext("2d");
  if (!ctx || !img.naturalWidth) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const ar = W / H;
  const cw = iw / ih > ar ? ih * ar : iw;
  const ch = iw / ih > ar ? ih : iw / ar;
  const [px, py] = pos.split(" ").map((v) => parseFloat(v) / 100);
  const cx = (iw - cw) * px;
  const cy = (ih - ch) * py;
  const half = ARC / 2;
  const sh = Math.sin(half);
  const k = TAPER / (1 - Math.cos(half));
  const scaleAt = (ox: number) => 1 - k * (1 - Math.cos(Math.asin(Math.max(-1, Math.min(1, (ox / W) * 2 - 1)) * sh)));
  const topAt = (ox: number) => (H * (1 - scaleAt(ox))) / 2;
  const r = CORNER * dpr;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r, topAt(r));
  for (let x = r; x <= W - r; x += 4) ctx.lineTo(x, topAt(x));
  ctx.lineTo(W - r, topAt(W - r));
  ctx.quadraticCurveTo(W, topAt(W), W, topAt(W) + r);
  ctx.lineTo(W, H - topAt(W) - r);
  ctx.quadraticCurveTo(W, H - topAt(W), W - r, H - topAt(W - r));
  for (let x = W - r; x >= r; x -= 4) ctx.lineTo(x, H - topAt(x));
  ctx.lineTo(r, H - topAt(r));
  ctx.quadraticCurveTo(0, H - topAt(0), 0, H - topAt(0) - r);
  ctx.lineTo(0, topAt(0) + r);
  ctx.quadraticCurveTo(0, topAt(0), r, topAt(r));
  ctx.closePath();
  ctx.clip();
  for (let ox = 0; ox < W; ox++) {
    const th = Math.asin((((ox + 0.5) / W) * 2 - 1) * sh);
    const u = th / ARC + 0.5;
    const sw = Math.max(1, (((2 * sh) / (W * ARC)) / Math.cos(th)) * cw);
    const sc = scaleAt(ox + 0.5);
    ctx.drawImage(img, cx + u * cw - sw / 2, cy, sw, ch, ox, (H * (1 - sc)) / 2, 1.5, H * sc);
  }
  // a soft dark gradient up from the bottom edge keeps the white title readable (painted into the same bitmap as the photograph)
  const gb = ctx.createLinearGradient(0, H * 0.3, 0, H);
  gb.addColorStop(0, "rgba(0,0,0,0)");
  gb.addColorStop(0.5, "rgba(0,0,0,0.28)");
  gb.addColorStop(1, "rgba(0,0,0,0.68)");
  ctx.fillStyle = gb;
  ctx.fillRect(0, 0, W, H);
  const gr = ctx.createLinearGradient(0, 0, W, 0); // a little shade at the sides, so the surface reads as gently wrapped
  gr.addColorStop(0, "rgba(0,0,0,0.12)");
  gr.addColorStop(0.3, "rgba(0,0,0,0)");
  gr.addColorStop(0.7, "rgba(0,0,0,0)");
  gr.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

const EDGE = "linear-gradient(90deg, transparent 0, #000 7%, #000 93%, transparent 100%)"; // soft edges: cards enter and leave without being cut off

const N = panels.length;
const COPIES = 2;
const ARC = 0.6; // how far round a cylinder each card wraps (radians): a gentle wrap, flat in the middle
const TAPER = 0.025; // the card is very slightly shorter at its sides: enough to feel curved, never an arch
const CORNER = 20; // card corner radius in CSS px: fixed, drawn into the bitmap so it never changes while the card moves
const TOTAL = N * COPIES;
const AUTO = N / 52; // panels per second: one full cycle of five in about 52 s
const MAX_V = 7; // panels per second: the fastest a fling may turn the cylinder
const START = 2; // "In-house production" starts in the centre

type Geo = { w: number; h: number; step: number; r: number; persp: number; pxPerPanel: number; labelFade: [number, number] };

/** Panel size and curvature for the gallery's width: a strong arc on desktop, gentler on narrow screens. */
function geometry(width: number): Geo {
  const wide = width >= 1024;
  const mid = width >= 640;
  const w = wide ? Math.min(width * 0.25, 400) : mid ? width * 0.34 : width * 0.68;
  const h = wide ? w * 1.25 : mid ? w * 1.3 : w * 1.3; // portrait cards
  const step = wide ? 24 : mid ? 23 : 21; // degrees between neighbouring panels (outer pair at about 48 degrees on desktop)
  const gap = w * 0.09;
  const r = (w + gap) / (2 * Math.sin(((step / 2) * Math.PI) / 180)); // neighbours sit one panel width (+ gap) apart
  // where labels start and finish fading (in panels from the centre): on narrow screens the outer labels go first
  const labelFade: [number, number] = wide ? [2.35, 2.95] : [1.45, 1.85];
  return { w, h, step, r, persp: wide ? 1500 : mid ? 1250 : 1000, pxPerPanel: w + gap, labelFade };
}

/** Server-render size (a 1280px-wide gallery) until the real width is measured. */
const G0 = geometry(1280);

const wrap = (s: number) => {
  let x = ((s % TOTAL) + TOTAL) % TOTAL;
  if (x >= TOTAL / 2) x -= TOTAL;
  return x;
};

export function WhyTrust() {
  const stage = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const dragged = useRef(false); // true once a gesture has turned the gallery, so the click that ends it never follows a card link
  const geo = useRef<Geo>(G0);
  const st = useRef({
    p: START,
    v: AUTO,
    keyTarget: null as number | null,
    drag: null as null | { id: number; x0: number; y0: number; p0: number; active: boolean; samples: { t: number; x: number }[] },
    hover: false,
    focus: false,
    paused: false,
    reduced: false,
  });
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);

  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const pics = useRef<(HTMLImageElement | null)[]>([]);
  const paintAll = useCallback(() => {
    for (let i = 0; i < TOTAL; i++) {
      const cv = canvases.current[i];
      const img = pics.current[i % N];
      if (cv && img?.complete) paintCard(cv, img, panels[i % N].pos, geo.current);
    }
  }, []);

  // load each photograph once, then paint every card (and repaint whenever the gallery is resized)
  useEffect(() => {
    let alive = true;
    panels.forEach((p, n) => {
      const img = new window.Image();
      img.onload = () => alive && paintAll();
      img.src = p.src;
      pics.current[n] = img;
    });
    return () => {
      alive = false;
    };
  }, [paintAll]);

  /** Places every panel for the current position. */
  const render = useCallback(() => {
    const g = geo.current;
    const { p } = st.current;
    for (let i = 0; i < TOTAL; i++) {
      const el = items.current[i];
      if (!el) continue;
      const s = wrap(i - p);
      const deg = s * g.step;
      const rad = (deg * Math.PI) / 180;
      const x = g.r * Math.sin(rad);
      const z = g.r * Math.cos(rad) - g.r; // every panel sits on the same ring: the centre is not pulled out of it
      const a = Math.abs(s);
      const op = a <= 2.35 ? 1 : a >= 2.95 ? 0 : 1 - (a - 2.35) / 0.6; // fade only far out, where a panel is nearly edge-on
      el.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${deg.toFixed(3)}deg)`;
      el.style.opacity = op.toFixed(3);
      el.style.visibility = op === 0 ? "hidden" : "";
      el.style.zIndex = String(100 - Math.round(a * 10));
      const lb = labels.current[i];
      if (lb) {
        // the title and arrow are part of the card (they turn with it); they fade out only far out, where a card is nearly edge-on
        const [f0, f1] = g.labelFade;
        lb.style.opacity = (a <= f0 ? 1 : a >= f1 ? 0 : 1 - (a - f0) / (f1 - f0)).toFixed(3);
      }
    }
  }, []);

  // Size the cylinder to the gallery and keep it sized.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const g = geometry(el.clientWidth);
      geo.current = g;
      el.style.setProperty("--w", `${g.w}px`);
      el.style.setProperty("--h", `${g.h}px`);
      el.style.setProperty("--persp", `${g.persp}px`);
      paintAll();
      render();
    };
    fit();
    setReady(true);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [render, paintAll]);

  // Reduced motion: no automatic turning and no momentum.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => {
      st.current.reduced = mq.matches;
      if (mq.matches) st.current.v = 0;
      setReduced(mq.matches);
    };
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  // The motion loop, only while the gallery is on screen and the tab is visible.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const tick = (_t: number, deltaMs: number) => {
      const s = st.current;
      const dt = Math.min(deltaMs / 1000, 0.05);
      if (s.drag?.active) return; // the pointer moves it directly
      if (s.keyTarget !== null) {
        s.p += (s.keyTarget - s.p) * (1 - Math.exp(-dt / 0.12));
        if (Math.abs(s.keyTarget - s.p) < 0.002) {
          s.p = s.keyTarget;
          s.keyTarget = null;
        }
        s.v = 0;
      } else {
        const idle = s.hover || s.focus || s.paused || s.reduced;
        const target = idle ? 0 : AUTO;
        // momentum (and pausing) eases towards the target speed: no jump and no direction snap
        s.v += (target - s.v) * (1 - Math.exp(-dt / (Math.abs(s.v) > AUTO * 2 ? 0.55 : 0.35)));
        s.p += s.v * dt;
      }
      render();
    };
    let on = false;
    let visible = false;
    const sync = () => {
      const want = visible && document.visibilityState === "visible";
      if (want && !on) gsap.ticker.add(tick);
      if (!want && on) gsap.ticker.remove(tick);
      on = want;
    };
    const io = new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      if (on) gsap.ticker.remove(tick);
    };
  }, [render]);

  /* ---- dragging: mouse at once, touch only after a clear horizontal gesture (vertical page scrolling stays native) ---- */
  const begin = (e: PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (!s.drag) return;
    s.drag.active = true;
    s.drag.x0 = e.clientX;
    s.drag.p0 = s.p;
    s.keyTarget = null;
    s.v = 0;
    dragged.current = true;
    e.currentTarget.style.cursor = ""; // the grabbing cursor (from data-drag) takes over
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.drag = "";
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const s = st.current;
    s.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, p0: s.p, active: false, samples: [{ t: e.timeStamp, x: e.clientX }] };
    dragged.current = false;
    // A press is not captured until the pointer has really moved (mouse: a few px, touch: a clear horizontal gesture), so a plain
    // click or tap still reaches the card's link.
  };
  /**
   * The cards sit in a 3D ring, and the browser's hit test only reaches part of each turned card, so a click or hover on the
   * rest of it would land on the ring and not on the card's link. This finds the card under the pointer from where it is drawn.
   */
  const cardAt = (x: number, y: number): HTMLElement | null => {
    const stageEl = stage.current;
    if (!stageEl) return null;
    const mid = stageEl.getBoundingClientRect().left + stageEl.clientWidth / 2;
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    for (const el of labels.current) {
      if (!el || (el.closest(".wt-item") as HTMLElement | null)?.style.visibility === "hidden") continue;
      const b = el.getBoundingClientRect();
      if (x < b.left || x > b.right || y < b.top || y > b.bottom) continue;
      const d = Math.abs(b.left + b.width / 2 - mid); // the card nearest the centre is the one in front
      if (d < bestD) {
        bestD = d;
        best = el;
      }
    }
    return best;
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    const d = s.drag;
    if (e.pointerType === "mouse" && !d?.active) e.currentTarget.style.cursor = cardAt(e.clientX, e.clientY) ? "pointer" : "";
    if (!d || d.id !== e.pointerId) return;
    if (!d.active) {
      const dx = Math.abs(e.clientX - d.x0);
      const dy = Math.abs(e.clientY - d.y0);
      const mouse = e.pointerType === "mouse";
      if (!mouse && dy > 8 && dy > dx) {
        s.drag = null; // a vertical gesture: leave it to the page
        return;
      }
      if (mouse ? dx > 4 : dx > 8 && dx > dy * 1.2) begin(e);
      else return;
    }
    s.p = d.p0 - (e.clientX - d.x0) / geo.current.pxPerPanel; // direct 1:1 with the pointer
    d.samples.push({ t: e.timeStamp, x: e.clientX });
    if (d.samples.length > 8) d.samples.shift();
    render();
  };
  const end = (e: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const s = st.current;
    const d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    s.drag = null;
    delete e.currentTarget.dataset.drag;
    // while the pointer was captured no leave event arrives: decide "hovering" from where the pointer actually is now
    if (e.pointerType === "mouse") {
      const r = e.currentTarget.getBoundingClientRect();
      s.hover = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    }
    if (!d.active) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    // release velocity from the last ~100 ms of movement, clamped; none under reduced motion or on cancel
    const recent = d.samples.filter((x) => e.timeStamp - x.t < 100);
    let v = 0;
    if (!cancelled && recent.length > 1) {
      const a = recent[0];
      const b = recent[recent.length - 1];
      const dt = (b.t - a.t) / 1000;
      if (dt > 0) v = -(b.x - a.x) / dt / geo.current.pxPerPanel;
    }
    s.v = s.reduced ? 0 : Math.max(-MAX_V, Math.min(MAX_V, v));
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const s = st.current;
    const base = s.keyTarget ?? Math.round(s.p);
    const to = base + (e.key === "ArrowRight" ? 1 : -1);
    if (s.reduced) {
      s.p = to;
      s.keyTarget = null;
      render();
    } else s.keyTarget = to;
  };

  const togglePause = () => {
    const next = !st.current.paused;
    st.current.paused = next;
    setPaused(next);
  };

  return (
    <section aria-labelledby="why-heading" className="wt">
      <h2 id="why-heading" className="wt-heading">
        Why trust Adinn
      </h2>
      <div
        className="wt-gallery"
        onFocus={(e) => {
          // only keyboard focus pauses (a mouse press on the gallery also focuses it, and must not stop the turning)
          st.current.focus = e.target.matches(":focus-visible");
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) st.current.focus = false;
        }}
      >
        <div
          ref={stage}
          className="wt-stage"
          data-ready={ready ? "" : undefined}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label="Why trust Adinn: five reasons. Use the left and right arrow keys to turn the gallery."
          style={{ "--w": `${G0.w}px`, "--h": `${G0.h}px`, "--persp": `${G0.persp}px`, WebkitMaskImage: EDGE, maskImage: EDGE } as CSSProperties}
          onKeyDown={onKey}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") st.current.hover = true;
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") st.current.hover = false;
          }}
          onClick={(e) => {
            // a click the browser sent to the ring (not to a card's link): follow the link of the card drawn under the pointer
            if (dragged.current || (e.target as Element).closest("a")) return;
            const hit = cardAt(e.clientX, e.clientY);
            const link = hit instanceof HTMLAnchorElement ? hit : stage.current?.querySelector<HTMLAnchorElement>("a.wt-link");
            if (hit && link) link.click();
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => end(e, false)}
          onPointerCancel={(e) => end(e, true)}
          onDragStart={(e) => e.preventDefault()}
        >
          <ul className="wt-ring">
            {Array.from({ length: TOTAL }, (_, i) => {
              const p = panels[i % N];
              const clone = i >= N;
              return (
                <li
                  key={i}
                  ref={(el) => {
                    items.current[i] = el;
                  }}
                  className="wt-item"
                  aria-hidden={clone ? true : undefined}
                >
                  <div className="wt-card" style={CARD}>
                    <canvas
                      ref={(el) => {
                        canvases.current[i] = el;
                      }}
                      aria-hidden="true"
                      style={{ display: "block", width: "100%", height: "100%" }}
                    />
                    {clone ? (
                      <div
                        ref={(el) => {
                          labels.current[i] = el;
                        }}
                        className="wt-link"
                      >
                        <CardBody label={p.label} text={p.text} />
                      </div>
                    ) : (
                      <Link
                        href="/about"
                        draggable={false}
                        onClick={(e) => {
                          if (dragged.current) e.preventDefault(); // never follow the link at the end of a drag
                        }}
                        ref={(el) => {
                          labels.current[i] = el;
                        }}
                        className="wt-link"
                      >
                        <CardBody label={p.label} text={p.text} />
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        {!reduced && (
          <button type="button" className="wt-pause" onClick={togglePause}>
            {paused ? (
              <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12">
                <path d="M4.5 3v10l8-5z" fill="currentColor" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12">
                <path d="M4.5 3h2.4v10H4.5zM9.1 3h2.4v10H9.1z" fill="currentColor" />
              </svg>
            )}
            {paused ? "Play" : "Pause"}
            <span className="sr-only"> the gallery</span>
          </button>
        )}
      </div>
      <div className="wt-foot">
        <Link href="/about" className="btn btn-primary wt-btn">
          More about Adinn
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
            <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>
    </section>
  );
}
