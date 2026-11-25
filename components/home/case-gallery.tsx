"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { gsap } from "@/lib/gsap";
import { lockScroll } from "@/lib/scroll-lock";
import { track } from "@/lib/track";
import type { CaseStudy } from "@/lib/cases";

/**
 * "Proof through actual work": a walk-in gallery. The viewer stands in the middle of a round room and the client frames hang
 * on its curved wall: the ones straight ahead are far and small, the ones to the sides are near, large and turned towards
 * you. Drag (or use the arrows / arrow keys) to turn the room; it settles on the nearest frame, whose film and case study are
 * offered underneath. All styling is inline so the section does not depend on the stylesheet.
 *
 * Geometry: the camera sits at the ring's centre. A frame at angle `a` is placed at x = R sin a, z = P - R cos a (P is the CSS
 * perspective distance) and turned by -a to face the camera. Two copies of the cases run round so it loops with no seam.
 */
const COPIES = 3;
const AUTO = 0.2; // frames per second: a very slow drift while idle

type Geo = { w: number; h: number; P: number; R: number; px: number; stageH: number; step: number; visible: number; sw: number };
/** A wide-angle view: P (the perspective distance) is a fraction of the width, so frames up to about 60 degrees round still fit. */
function geometry(width: number): Geo {
  const narrow = width < 640;
  const P = narrow ? width * 0.62 : Math.max(width * 0.3, 260);
  const R = P * (narrow ? 1.6 : 2.2);
  const w = narrow ? P * 0.62 : P * 0.55;
  return { w, h: w * 0.78, P, R, px: narrow ? 110 : 95, stageH: narrow ? 440 : 540, sw: width, step: narrow ? 30 : 15, visible: narrow ? 1.9 : 4.2 };
}

export function CaseGallery({ cases }: { cases: CaseStudy[] }) {
  const N = cases.length;
  const TOTAL = N * COPIES;
  const wrap = useCallback(
    (s: number) => {
      let x = ((s % TOTAL) + TOTAL) % TOTAL;
      if (x >= TOTAL / 2) x -= TOTAL;
      return x;
    },
    [TOTAL],
  );

  const stage = useRef<HTMLDivElement>(null);
  const frames = useRef<(HTMLLIElement | null)[]>([]);
  const geo = useRef<Geo>(geometry(1200));
  const st = useRef({
    p: 0,
    v: 0,
    target: null as number | null,
    drag: null as null | { id: number; x0: number; p0: number; moved: boolean; samples: { t: number; x: number }[] },
    hover: false,
    reduced: false,
  });
  const dialog = useRef<HTMLDialogElement>(null);
  const unlock = useRef<((restore?: boolean) => void) | null>(null);
  const [active, setActive] = useState(0);
  const [film, setFilm] = useState<CaseStudy | null>(null);
  const [geoState, setGeoState] = useState<Geo>(geometry(1200));
  const activeRef = useRef(0);

  const render = useCallback(() => {
    const g = geo.current;
    const { p } = st.current;
    for (let i = 0; i < TOTAL; i++) {
      const el = frames.current[i];
      if (!el) continue;
      const s = wrap(i - p);
      const a = Math.abs(s);
      const rad = (s * g.step * Math.PI) / 180;
      const x = g.R * Math.sin(rad);
      const z = g.P - g.R * Math.cos(rad);
      const op = a <= g.visible - 0.8 ? 1 : a >= g.visible ? 0 : 1 - (a - (g.visible - 0.8)) / 0.8;
      el.style.transform = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${(-s * g.step).toFixed(2)}deg)`;
      el.style.opacity = op.toFixed(3);
      el.style.visibility = op === 0 ? "hidden" : "visible";
      el.style.zIndex = String(100 - Math.round(a * 10));
    }
    const near = ((Math.round(p) % N) + N) % N;
    if (near !== activeRef.current) {
      activeRef.current = near;
      setActive(near);
    }
  }, [TOTAL, N, wrap]);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const g = geometry(el.clientWidth);
      geo.current = g;
      el.style.setProperty("--cw", `${g.w}px`);
      el.style.setProperty("--ch", `${g.h}px`);
      setGeoState(g);
      render();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [render]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => {
      st.current.reduced = mq.matches;
    };
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  // motion loop: only while the section is on screen
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const tick = (_t: number, deltaMs: number) => {
      const s = st.current;
      const dt = Math.min(deltaMs / 1000, 0.05);
      if (s.drag?.moved) return;
      if (s.target !== null) {
        s.p += (s.target - s.p) * (1 - Math.exp(-dt / 0.16));
        if (Math.abs(s.target - s.p) < 0.002) {
          s.p = s.target;
          s.target = null;
        }
        s.v = 0;
      } else if (Math.abs(s.v) > 0.05) {
        // momentum after a drag, then settle on the nearest frame
        s.p += s.v * dt;
        s.v *= Math.exp(-dt / 0.45);
        if (Math.abs(s.v) <= 0.05) {
          s.v = 0;
          s.target = Math.round(s.p);
        }
      } else if (!s.hover && !s.reduced && !film) {
        s.p += AUTO * dt;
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
  }, [render, film]);

  /* ---- drag: mouse at once; touch only after a clear horizontal gesture, so vertical page scrolling stays native ---- */
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const s = st.current;
    s.drag = { id: e.pointerId, x0: e.clientX, p0: s.p, moved: false, samples: [{ t: e.timeStamp, x: e.clientX }] };
    s.target = null;
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    const d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x0) < 6) return;
      d.moved = true;
      d.p0 = s.p;
      d.x0 = e.clientX;
      s.v = 0;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    s.p = d.p0 - (e.clientX - d.x0) / geo.current.px;
    d.samples.push({ t: e.timeStamp, x: e.clientX });
    if (d.samples.length > 8) d.samples.shift();
    render();
  };
  const onUp = (e: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const s = st.current;
    const d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    s.drag = null;
    if (!d.moved) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const recent = d.samples.filter((x) => e.timeStamp - x.t < 100);
    let v = 0;
    if (!cancelled && recent.length > 1) {
      const a = recent[0];
      const b = recent[recent.length - 1];
      const dt = (b.t - a.t) / 1000;
      if (dt > 0) v = -(b.x - a.x) / dt / geo.current.px;
    }
    if (s.reduced || Math.abs(v) < 0.4) s.target = Math.round(s.p);
    else s.v = Math.max(-6, Math.min(6, v));
  };

  const go = (dir: number) => {
    const s = st.current;
    s.v = 0;
    const to = (s.target ?? Math.round(s.p)) + dir;
    if (s.reduced) {
      s.p = to;
      s.target = null;
      render();
    } else s.target = to;
  };

  // film dialog
  useEffect(() => {
    const d = dialog.current;
    if (!film || !d || d.open) return;
    unlock.current = lockScroll();
    d.showModal();
  }, [film]);
  useEffect(
    () => () => {
      unlock.current?.(false);
    },
    [],
  );

  const c = cases[active];
  const wall: CSSProperties = {
    position: "relative",
    overflow: "hidden",
    borderRadius: 28,
    background: "#e9e9e5",
  };

  return (
    <div>
      <div
        ref={stage}
        role="region"
        aria-roledescription="carousel"
        aria-label="Client work. Drag, or use the left and right arrow keys, to turn the gallery."
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            go(-1);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            go(1);
          }
        }}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") st.current.hover = true;
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") st.current.hover = false;
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={(e) => onUp(e, false)}
        onPointerCancel={(e) => onUp(e, true)}
        onDragStart={(e) => e.preventDefault()}
        style={{
          ...wall,
          height: geoState.stageH,
          perspective: geoState.P,
          perspectiveOrigin: "50% 42%",
          touchAction: "pan-y",
          cursor: "grab",
          userSelect: "none",
        }}
      >
        {/* the room: a round wall seen from its middle, so its top and bottom edges sweep up towards the sides (y grows as sqrt(P^2 + x^2)) */}
        <Room g={geoState} />
        <ul style={{ position: "absolute", inset: 0, margin: 0, padding: 0, listStyle: "none", transformStyle: "preserve-3d" }}>
          {Array.from({ length: TOTAL }, (_, i) => {
            const k = cases[i % N];
            const clone = i >= N;
            return (
              <li
                key={i}
                ref={(el) => {
                  frames.current[i] = el;
                }}
                aria-hidden={clone ? true : undefined}
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "42%",
                  width: "var(--cw)",
                  height: "var(--ch)",
                  marginLeft: "calc(var(--cw) / -2)",
                  marginTop: "calc(var(--ch) / -2)",
                  willChange: "transform",
                }}
              >
                {/* the niche behind the frame */}
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: "-14% -10%",
                    borderRadius: 999,
                    background: "rgba(255,255,255,0.9)",
                    boxShadow: "0 0 50px 18px rgba(255,255,255,0.8)",
                  }}
                />
                <div
                  style={{
                    position: "relative",
                    display: "flex",
                    height: "100%",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 14,
                    background: "#ffffff",
                    boxShadow: "0 18px 40px -16px rgba(17,17,17,0.35), 0 0 0 1px rgba(17,17,17,0.06)",
                  }}
                >
                  {k.logo && (
                    <Image
                      src={`/clients/${k.logo.file}.webp`}
                      alt={clone ? "" : k.client}
                      width={k.logo.w}
                      height={k.logo.h}
                      sizes="260px"
                      draggable={false}
                      style={{ width: "62%", height: "62%", objectFit: "contain", pointerEvents: "none" }}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div
          aria-live="polite"
          style={{ position: "absolute", left: 0, right: 0, bottom: 18, zIndex: 150, textAlign: "center", color: "#fff", pointerEvents: "none" }}
        >
          <p style={{ fontSize: 11, letterSpacing: "0.22em", textTransform: "uppercase", opacity: 0.65 }}>You are looking at</p>
          <p style={{ margin: "4px 0 6px", fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.01em" }}>{c.client}</p>
          <p style={{ display: "flex", justifyContent: "center", gap: "0.25rem 1.25rem", flexWrap: "wrap", pointerEvents: "auto" }}>
            <button
              type="button"
              onClick={() => {
                track("case_film_play", { client: c.client });
                setFilm(c);
              }}
              style={{ color: "#fff", fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase", borderBottom: "1px solid #fff", padding: "6px 0" }}
            >
              Watch the film
            </button>
            <Link href={`/work#${c.id}`} style={{ color: "#fff", fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase", borderBottom: "1px solid rgba(255,255,255,0.5)", padding: "6px 0" }}>
              Case study →
            </Link>
          </p>
        </div>
        <button type="button" onClick={() => go(-1)} aria-label="Previous client" style={arrow("left")}>
          <Chevron flip />
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Next client" style={arrow("right")}>
          <Chevron />
        </button>
      </div>

      <dialog
        ref={dialog}
        aria-label={film ? `${film.client} campaign film` : "Campaign film"}
        data-lenis-prevent=""
        onClose={() => {
          unlock.current?.(true);
          unlock.current = null;
          setFilm(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        style={{ margin: "auto", width: "min(92vw, 960px)", border: 0, padding: 0, borderRadius: 16, background: "#111", overflow: "hidden" }}
      >
        {film && (
          <div style={{ position: "relative" }}>
            <video
              src={film.video}
              controls
              autoPlay
              playsInline
              preload="metadata"
              style={{ display: "block", width: "100%", aspectRatio: "16 / 9", background: "#000" }}
            />
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close film"
              style={{
                position: "absolute",
                top: 10,
                right: 10,
                width: 36,
                height: 36,
                borderRadius: 999,
                background: "rgba(255,255,255,0.92)",
                color: "#111",
                fontSize: 18,
                lineHeight: 1,
              }}
            >
              ×
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}

function Room({ g }: { g: Geo }) {
  const W = g.sw;
  const H = g.stageH;
  const cy = H * 0.42;
  const up = g.h * 1.05; // world height of the wall above the frames' centre line
  const down = g.h * 0.9; // and below it, down to the floor
  const xs: number[] = [];
  for (let x = 0; x <= W + 12; x += 12) xs.push(Math.min(x, W));
  const k = (x: number) => Math.sqrt(g.P * g.P + (x - W / 2) ** 2) / g.R;
  const top = xs.map((x) => `${x.toFixed(1)},${(cy - up * k(x)).toFixed(1)}`);
  const bot = xs.map((x) => `${x.toFixed(1)},${(cy + down * k(x)).toFixed(1)}`);
  return (
    <svg aria-hidden="true" width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, display: "block", pointerEvents: "none" }}>
      <defs>
        <linearGradient id="cg-wall" x1="0" x2="1">
          <stop offset="0" stopColor="#f3f3ef" />
          <stop offset="0.5" stopColor="#e6e6e1" />
          <stop offset="1" stopColor="#f3f3ef" />
        </linearGradient>
        <radialGradient id="cg-floor" cx="0.5" cy="0.2" r="0.8">
          <stop offset="0" stopColor="#3a3a3d" />
          <stop offset="1" stopColor="#1d1d20" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#cg-wall)" />
      <polygon points={`0,0 ${W},0 ${[...top].reverse().join(" ")}`} fill="#151922" />
      <polygon points={`${bot.join(" ")} ${W},${H} 0,${H}`} fill="url(#cg-floor)" />
    </svg>
  );
}

const arrow = (side: "left" | "right"): CSSProperties => ({
  position: "absolute",
  [side]: 14,
  top: "42%",
  marginTop: -21,
  zIndex: 200,
  display: "grid",
  placeItems: "center",
  width: 42,
  height: 42,
  borderRadius: 999,
  background: "rgba(255,255,255,0.92)",
  border: "1px solid rgba(17,17,17,0.12)",
  color: "#111",
  cursor: "pointer",
});

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
