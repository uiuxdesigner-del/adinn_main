"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * PrismCarousel: an original canvas carousel (written for this site; no external component or licence). One large card in
 * the centre, progressively narrower neighbours either side, inactive cards in monochrome and slightly dimmed. The active
 * card's colour sweeps in by a moving clip (no cross-fade), a faint prism fringe follows fast movement, and the strip can be
 * dragged with inertia and snaps to a card.
 *
 * Everything is drawn into one 2D canvas; images must be same-origin (or CORS-enabled) so their grey and channel copies can be
 * prepared once. Motion runs on requestAnimationFrame only while something moves, and nothing runs while the carousel is
 * off screen or the tab is hidden. Reduced motion: no autoplay, no sweep, no fringe, and moves without gliding.
 */
export type PrismItem = { src: string; alt: string; title?: string; subtitle?: string; href?: string };

type Props = {
  items: PrismItem[];
  startIndex?: number;
  /** card width / height */
  aspect?: number;
  /** centre card width as a share of the component width (desktop) */
  size?: number;
  /** neighbour card height relative to the centre card */
  neighborScale?: number;
  gap?: number;
  radius?: number;
  /** colour left in inactive cards (0 = monochrome) */
  saturation?: number;
  /** darkening of inactive cards (0..1) */
  dim?: number;
  /** 0 = colour switches at once, 1 = colour sweeps across the card */
  sweep?: number;
  /** seconds */
  sweepDuration?: number;
  /** strength of the prism fringe while moving (0 = none) */
  dispersion?: number;
  autoplay?: boolean;
  /** seconds between autoplay steps */
  interval?: number;
  loop?: boolean;
  captions?: boolean;
  controls?: boolean;
  draggable?: boolean;
  wheel?: boolean;
  pauseOnHover?: boolean;
  backgroundColor?: string;
  paused?: boolean;
  /** maximum device pixel ratio for the canvas */
  dpr?: number;
  ariaLabel?: string;
  onIndexChange?: (index: number) => void;
  onSelect?: (item: PrismItem, index: number) => void;
  /** Custom caption area (e.g. a quote), rendered between the image strip and the controls. */
  children?: React.ReactNode;
};

type Prepared = { color: HTMLCanvasElement; gray: HTMLCanvasElement; red: HTMLCanvasElement; blue: HTMLCanvasElement };

const WIDTH_STEPS = [1, 0.31, 0.105, 0.035, 0]; // card width relative to the centre card, by distance from the centre

const smooth = (t: number) => t * t * (3 - 2 * t);
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Grey and red/blue channel copies of an image, prepared once so drawing never filters pixels per frame. */
function prepare(img: HTMLImageElement): Prepared | null {
  const scale = Math.min(1, 1400 / img.naturalWidth);
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const mk = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  const color = mk();
  const cx = color.getContext("2d");
  if (!cx) return null;
  cx.drawImage(img, 0, 0, w, h);
  let data: ImageData;
  try {
    data = cx.getImageData(0, 0, w, h);
  } catch {
    return { color, gray: color, red: color, blue: color }; // cross-origin image: draw it, but without the effects
  }
  const gray = mk();
  const red = mk();
  const blue = mk();
  const g = new ImageData(w, h);
  const r = new ImageData(w, h);
  const b = new ImageData(w, h);
  const s = data.data;
  for (let i = 0; i < s.length; i += 4) {
    const y = 0.2126 * s[i] + 0.7152 * s[i + 1] + 0.0722 * s[i + 2];
    g.data[i] = g.data[i + 1] = g.data[i + 2] = y;
    g.data[i + 3] = 255;
    r.data[i] = s[i];
    r.data[i + 3] = 255;
    b.data[i + 2] = s[i + 2];
    b.data[i + 3] = 255;
  }
  gray.getContext("2d")!.putImageData(g, 0, 0);
  red.getContext("2d")!.putImageData(r, 0, 0);
  blue.getContext("2d")!.putImageData(b, 0, 0);
  return { color, gray, red, blue };
}

/** Draws `src` into the rectangle like CSS object-fit: cover (centred crop), so narrow cards show the middle of the image. */
function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
  const sa = src.width / src.height;
  const da = w / h;
  let sw = src.width;
  let sh = src.height;
  if (sa > da) sw = sh * da;
  else sh = sw / da;
  ctx.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, x, y, w, h);
}

export function PrismCarousel({
  items,
  startIndex = 0,
  aspect = 1.5,
  size = 0.62,
  neighborScale = 0.66,
  gap = 14,
  radius = 18,
  saturation = 0,
  dim = 0.2,
  sweep = 1,
  sweepDuration = 1.1,
  dispersion = 1,
  autoplay = false,
  interval = 4.5,
  loop = true,
  captions = false,
  controls = true,
  draggable = true,
  wheel = false,
  pauseOnHover = true,
  backgroundColor = "#0A0A0A",
  paused = false,
  dpr = 2,
  ariaLabel = "Carousel",
  onIndexChange,
  onSelect,
  children,
}: Props) {
  const n = items.length;
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(() => mod(startIndex, Math.max(1, n)));
  const [playing, setPlaying] = useState(autoplay);
  const [reduced, setReduced] = useState(false);

  // all per-frame state lives in a ref: React never re-renders during motion
  const s = useRef({
    p: mod(startIndex, Math.max(1, n)), // continuous position (in cards)
    v: 0, // velocity (cards per second)
    target: mod(startIndex, Math.max(1, n)),
    colour: items.map((_, i) => (i === mod(startIndex, Math.max(1, n)) ? 1 : 0)) as number[],
    dir: 1,
    drag: null as null | { id: number; x0: number; y0: number; p0: number; active: boolean; samples: { t: number; x: number }[]; mouse: boolean },
    dragged: false,
    hover: false,
    focus: false,
    visible: false,
    raf: 0,
    last: 0,
    W: 0,
    H: 0,
    cw: 0,
    ch: 0,
    step: 1,
    reduced: false,
  });
  const prepared = useRef<(Prepared | null)[]>([]);
  const indexChange = useRef(onIndexChange);
  const indexRef = useRef(mod(startIndex, Math.max(1, n)));
  useEffect(() => {
    indexChange.current = onIndexChange;
  }, [onIndexChange]);

  /** Horizontal centre offset and size of a card `d` cards away from the centre (d may be fractional). */
  const layout = useCallback(
    (d: number) => {
      const st = s.current;
      const a = Math.abs(d);
      const i0 = Math.min(WIDTH_STEPS.length - 1, Math.floor(a));
      const i1 = Math.min(WIDTH_STEPS.length - 1, i0 + 1);
      const f = a - Math.floor(a);
      // centre position of each integer distance, built outwards so neighbouring cards keep the gap between them
      const X = [0];
      for (let k = 1; k < WIDTH_STEPS.length; k++) X[k] = X[k - 1] + (st.W * WIDTH_STEPS[k - 1]) / 2 + gap + (st.W * WIDTH_STEPS[k]) / 2;
      const x = X[i0] + (X[i1] - X[i0]) * f;
      const wf = WIDTH_STEPS[i0] + (WIDTH_STEPS[i1] - WIDTH_STEPS[i0]) * f;
      const hf = a >= 1 ? neighborScale : 1 + (neighborScale - 1) * smooth(a);
      return { x: Math.sign(d) * x, w: st.W * wf, h: st.H * hf };
    },
    [gap, neighborScale],
  );

  const draw = useCallback(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    const st = s.current;
    if (!cv || !ctx || !st.W) return;
    const ratio = cv.width / st.cw;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, st.cw, st.ch);
    const cy = st.ch / 2;
    const speed = Math.abs(st.v);
    // draw from the outside in, so the centre card is on top
    const order = items.map((_, i) => i).sort((a, b) => Math.abs(dist(b)) - Math.abs(dist(a)));
    function dist(i: number) {
      let d = i - st.p;
      if (loop && n > 1) d = mod(d + n / 2, n) - n / 2;
      return d;
    }
    for (const i of order) {
      const d = dist(i);
      if (Math.abs(d) > WIDTH_STEPS.length - 1.05) continue;
      const pr = prepared.current[i];
      const { x, w, h } = layout(d);
      if (w < 2) continue;
      const x0 = st.cw / 2 + x - w / 2;
      const y0 = cy - h / 2;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x0, y0, w, h, Math.min(radius, w / 2, h / 2));
      ctx.clip();
      if (!pr) {
        ctx.fillStyle = "#1c1c1c";
        ctx.fillRect(x0, y0, w, h);
        ctx.restore();
        continue;
      }
      const c = st.colour[i];
      // monochrome (and dimmed) base
      drawCover(ctx, pr.gray, x0, y0, w, h);
      if (saturation > 0) {
        ctx.globalAlpha = saturation;
        drawCover(ctx, pr.color, x0, y0, w, h);
        ctx.globalAlpha = 1;
      }
      // colour, revealed by a clip that sweeps across the card in the direction of travel (one image, never two at once)
      if (c > 0.001) {
        ctx.save();
        ctx.beginPath();
        const cwid = w * c;
        if (st.dir >= 0) ctx.rect(x0, y0, cwid, h);
        else ctx.rect(x0 + w - cwid, y0, cwid, h);
        ctx.clip();
        drawCover(ctx, pr.color, x0, y0, w, h);
        ctx.restore();
      }
      // dimming of what is still monochrome
      const shade = dim * (1 - c);
      if (shade > 0.001) {
        ctx.fillStyle = `rgba(0,0,0,${shade})`;
        ctx.fillRect(x0, y0, w, h);
      }
      // prism fringe: a faint red/blue offset while the strip moves fast
      if (dispersion > 0 && !st.reduced && speed > 0.15 && Math.abs(d) < 1.5) {
        const off = Math.min(5, speed * 2.2) * dispersion;
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = Math.min(0.28, speed * 0.1) * dispersion;
        drawCover(ctx, pr.red, x0 - off, y0, w, h);
        drawCover(ctx, pr.blue, x0 + off, y0, w, h);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }, [items, layout, loop, n, radius, saturation, dim, dispersion, backgroundColor]);

  /** Steps the motion; keeps running only while something is moving. */
  const tick = useCallback(
    (now: number) => {
      const st = s.current;
      st.raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - (st.last || now)) / 1000));
      st.last = now;
      let moving = false;
      if (!st.drag?.active) {
        if (st.reduced) {
          st.p = st.target;
          st.v = 0;
        } else {
          // critically damped spring towards the snapped card
          const k = 70;
          const damp = 2 * Math.sqrt(k);
          st.v += (k * (st.target - st.p) - damp * st.v) * dt;
          st.p += st.v * dt;
          if (Math.abs(st.target - st.p) < 0.0005 && Math.abs(st.v) < 0.002) {
            st.p = st.target;
            st.v = 0;
          } else moving = true;
        }
      } else moving = true;
      // colour sweep: the active card gains colour, the others lose it
      const active = mod(Math.round(st.target), n);
      const rate = st.reduced || sweep <= 0 ? Infinity : 1 / Math.max(0.05, sweepDuration);
      st.colour = st.colour.map((c, i) => {
        const goal = i === active ? 1 : 0;
        if (c === goal) return c;
        moving = true;
        const next = c + Math.sign(goal - c) * Math.min(Math.abs(goal - c), rate * dt);
        return Math.abs(goal - next) < 0.001 ? goal : next;
      });
      draw();
      if (moving && st.visible && !document.hidden) st.raf = requestAnimationFrame((t) => tickRef.current(t));
    },
    [draw, n, sweep, sweepDuration],
  );
  // The frame loop schedules itself through this ref, so it always runs the latest `tick`.
  const tickRef = useRef(tick);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- a ref that mirrors the latest callback, updated after render
    tickRef.current = tick;
  }, [tick]);

  const kick = useCallback(() => {
    const st = s.current;
    if (st.raf || !st.visible) return;
    st.last = performance.now();
    st.raf = requestAnimationFrame((t) => tickRef.current(t));
  }, []);

  /** Moves to `target` (an unwrapped card position) and reports the new index. */
  const goTo = useCallback(
    (target: number) => {
      const st = s.current;
      if (!loop) target = Math.max(0, Math.min(n - 1, target));
      if (target !== st.target) st.dir = target > st.target ? 1 : -1;
      st.target = target;
      const idx = mod(Math.round(target), n);
      if (idx !== indexRef.current) {
        indexRef.current = idx;
        setIndex(idx);
        indexChange.current?.(idx);
      }
      kick();
    },
    [kick, loop, n],
  );
  const step = useCallback((by: number) => goTo(Math.round(s.current.target) + by), [goTo]);

  // size the canvas to the component
  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const fit = () => {
      const st = s.current;
      const cw = el.clientWidth;
      const narrow = cw < 640;
      // phones: a larger share of the width keeps the active image readable; neighbours stay small slivers
      let W = cw * (narrow ? 0.66 : size);
      // keep the card comfortably inside a laptop screen (about half the window height)
      W = Math.min(W, 880, window.innerHeight * 0.5 * aspect);
      const H = W / aspect;
      const ch = Math.round(H + 24); // tight: just the centre card plus a little room
      st.W = W;
      st.H = H;
      st.cw = cw;
      st.ch = ch;
      st.step = layout(1).x || 1;
      const ratio = Math.min(window.devicePixelRatio || 1, dpr);
      cv.width = Math.round(cw * ratio);
      cv.height = Math.round(ch * ratio);
      cv.style.height = `${ch}px`;
      draw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [aspect, size, dpr, draw, layout]);

  // load and prepare the images
  useEffect(() => {
    let alive = true;
    items.forEach((it, i) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (!alive) return;
        prepared.current[i] = prepare(img);
        draw();
      };
      img.src = it.src;
    });
    return () => {
      alive = false;
    };
  }, [items, draw]);

  // reduced motion
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => {
      s.current.reduced = mq.matches;
      setReduced(mq.matches);
    };
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  // only work while on screen and the tab is visible
  useEffect(() => {
    const el = root.current;
    const st = s.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      s.current.visible = e.isIntersecting;
      if (e.isIntersecting) kick();
    });
    io.observe(el);
    const onVis = () => {
      if (!document.hidden) kick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
  }, [kick]);

  // autoplay: one step per interval while playing, visible and not hovered, focused, dragged or reduced
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (!autoplay || !playing || paused || reduced || hold || n < 2) return;
    const t = window.setInterval(() => {
      const st = s.current;
      if (!st.visible || document.hidden || st.drag) return;
      step(1);
    }, Math.max(1, interval) * 1000);
    return () => window.clearInterval(t);
  }, [autoplay, playing, paused, reduced, hold, interval, n, step]);
  const syncHold = () => {
    const st = s.current;
    setHold((pauseOnHover && st.hover) || st.focus || !!st.drag);
  };

  /* ---- dragging: mouse after a few px, touch only after a clear horizontal gesture (vertical page scrolling stays native) ---- */
  const begin = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = s.current;
    if (!st.drag) return;
    st.drag.active = true;
    st.drag.x0 = e.clientX;
    st.drag.p0 = st.p;
    st.v = 0;
    st.dragged = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.style.cursor = "grabbing";
    syncHold();
    kick();
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggable || n < 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
    const st = s.current;
    st.dragged = false;
    st.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, p0: st.p, active: false, samples: [{ t: e.timeStamp, x: e.clientX }], mouse: e.pointerType === "mouse" };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = s.current;
    const d = st.drag;
    if (!d || d.id !== e.pointerId) {
      // hover cursor: hand over cards that do something when clicked
      if (e.pointerType === "mouse") e.currentTarget.style.cursor = hitCard(e) !== null ? "pointer" : draggable ? "grab" : "";
      return;
    }
    if (!d.active) {
      const dx = Math.abs(e.clientX - d.x0);
      const dy = Math.abs(e.clientY - d.y0);
      if (!d.mouse && dy > 8 && dy > dx) {
        st.drag = null; // vertical: leave it to the page
        return;
      }
      if (d.mouse ? dx > 4 : dx > 8 && dx > dy * 1.2) begin(e);
      else return;
    }
    st.p = d.p0 - (e.clientX - d.x0) / st.step;
    d.samples.push({ t: e.timeStamp, x: e.clientX });
    if (d.samples.length > 8) d.samples.shift();
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLCanvasElement>, cancel: boolean) => {
    const st = s.current;
    const d = st.drag;
    if (!d || d.id !== e.pointerId) return;
    st.drag = null;
    e.currentTarget.style.cursor = draggable ? "grab" : "";
    syncHold();
    if (!d.active) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const recent = d.samples.filter((x) => e.timeStamp - x.t < 100);
    let v = 0;
    if (!cancel && recent.length > 1) {
      const a = recent[0];
      const b = recent[recent.length - 1];
      const dt = (b.t - a.t) / 1000;
      if (dt > 0) v = -(b.x - a.x) / dt / st.step;
    }
    st.v = st.reduced ? 0 : Math.max(-6, Math.min(6, v));
    goTo(Math.round(st.p + st.v * 0.28)); // inertia, then snap to a card
  };

  /** Index of the card under the pointer: neighbours always (they bring themselves to the centre), the centre only if it leads somewhere. */
  const hitCard = (e: { clientX: number; clientY: number; currentTarget: HTMLCanvasElement }): number | null => {
    const st = s.current;
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    let best: number | null = null;
    let bestA = Infinity;
    for (let i = 0; i < n; i++) {
      let d = i - st.p;
      if (loop && n > 1) d = mod(d + n / 2, n) - n / 2;
      const { x, w, h } = layout(d);
      const x0 = st.cw / 2 + x - w / 2;
      const y0 = st.ch / 2 - h / 2;
      if (px >= x0 && px <= x0 + w && py >= y0 && py <= y0 + h && Math.abs(d) < bestA) {
        bestA = Math.abs(d);
        best = i;
      }
    }
    if (best === null) return null;
    const isCentre = best === mod(Math.round(st.target), n);
    if (isCentre && !items[best].href && !onSelect) return null;
    return best;
  };
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const st = s.current;
    if (st.dragged) return; // the click that ends a drag never selects
    const i = hitCard(e);
    if (i === null) return;
    const activeIdx = mod(Math.round(st.target), n);
    if (i !== activeIdx) {
      let d = i - st.target;
      if (loop) d = mod(d + n / 2, n) - n / 2;
      goTo(Math.round(st.target + d));
      return;
    }
    if (onSelect) onSelect(items[i], i);
    else if (items[i].href) window.location.assign(items[i].href!);
  };

  const pad = (x: number) => String(x).padStart(2, "0");
  const showAutoplayToggle = autoplay && !reduced && n > 1;

  return (
    <div
      ref={root}
      className="pc"
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      style={{ background: backgroundColor }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") {
          s.current.hover = true;
          syncHold();
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") {
          s.current.hover = false;
          syncHold();
        }
      }}
      onFocus={() => {
        s.current.focus = true;
        syncHold();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          s.current.focus = false;
          syncHold();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          step(1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          step(-1);
        }
      }}
      onWheel={
        wheel
          ? (e) => {
              if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 20) step(e.deltaX > 0 ? 1 : -1);
            }
          : undefined
      }
    >
      <canvas
        ref={canvas}
        className="pc-canvas"
        role="img"
        aria-label={items[index]?.alt}
        style={{ cursor: draggable ? "grab" : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => onPointerEnd(e, false)}
        onPointerCancel={(e) => onPointerEnd(e, true)}
        onClick={onClick}
      />
      {captions && (items[index]?.title || items[index]?.subtitle) && (
        <div className="pc-caption">
          {items[index]?.title && <p className="pc-title">{items[index].title}</p>}
          {items[index]?.subtitle && <p className="pc-sub">{items[index].subtitle}</p>}
        </div>
      )}
      {children}
      {controls && n > 1 && (
        <div className="pc-controls">
          <button type="button" className="pc-btn" aria-label="Previous" onClick={() => step(-1)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
              <path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="pc-count" aria-hidden="true">
            {pad(index + 1)} / {pad(n)}
          </span>
          <button type="button" className="pc-btn" aria-label="Next" onClick={() => step(1)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
              <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {showAutoplayToggle && (
            <button
              type="button"
              className="pc-btn pc-play"
              aria-pressed={!playing}
              aria-label={playing ? "Pause automatic rotation" : "Resume automatic rotation"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? (
                <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12">
                  <path d="M4.5 3h2.4v10H4.5zM9.1 3h2.4v10H9.1z" fill="currentColor" />
                </svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12">
                  <path d="M4.5 3v10l8-5z" fill="currentColor" />
                </svg>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
