"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode, Ref } from "react";

/**
 * A liquid-glass surface, built from the things that make a thick slab of glass look like glass:
 *
 *  1. Lensing. The edge is a convex squircle bevel. Light passing through it is bent along the surface normal following the bevel's
 *     real slope (steep at the rim, flat toward the middle), so the page behind wraps hard around the rim. The whole slab also
 *     magnifies slightly, like a lens. Both come from one SVG displacement map computed from the element's real rounded shape and
 *     applied inside the backdrop filter.
 *  2. Dispersion. Red, green and blue are bent by slightly different amounts, which leaves the colour fringe real glass has at its edge.
 *  3. A light frost (small blur, extra saturation, a brightness lift): the middle stays clear, like real glass; labels get a soft halo.
 *  4. Specular light. A highlight map computed from the same shape: a crisp rim light where the edge faces the light (top-left), a
 *     weaker bounce on the opposite edge (bottom-right), and a soft inner glow following the bevel. It sits under the content.
 *  5. Body: a faint tint with a top sheen, inner shading and a soft two-layer lift (globals.css, `.lg-glass`).
 *
 * `tone` says what is behind it ("light" or "dark") so tint, glow and highlight stay legible on both.
 *
 * Lensing needs an SVG filter inside `backdrop-filter`, which only Chromium supports. Elsewhere you get the same glass without the
 * bending (frost, tint, specular light, shading).
 */
const MAX_SHIFT = 26; // px the backdrop is moved at the very rim (red channel; green and blue move a little less)
const BEZEL = 30; // px, how far in from the edge the curved bevel reaches (capped to 36% of the element's height, leaving a clear band through the middle)
const ZOOM = 0.04; // the slab magnifies what is behind it by this much
const DISPERSION = [1, 0.92, 0.84] as const; // relative bend for red, green, blue
const FROST = "blur(2.5px) saturate(1.7) brightness(1.02)";

const supportsRefraction = () =>
  typeof CSS !== "undefined" &&
  CSS.supports("backdrop-filter", "url(#a) blur(1px)") &&
  ((navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands.some((b) => /Chromium/.test(b.brand)) ?? false);

type Shape = { w: number; h: number; r: number };

/** Signed distance in from the edge of a rounded rectangle centred at 0, plus the outward surface normal at the nearest edge. */
function edge(px: number, py: number, hx: number, hy: number, r: number) {
  const qx = Math.abs(px) - (hx - r);
  const qy = Math.abs(py) - (hy - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const len = Math.hypot(ox, oy);
  const inside = -(len + Math.min(Math.max(qx, qy), 0) - r);
  let nx = 0;
  let ny = 0;
  if (len > 0) {
    nx = (ox / len) * Math.sign(px);
    ny = (oy / len) * Math.sign(py);
  } else if (qx > qy) nx = Math.sign(px);
  else ny = Math.sign(py);
  return { inside, nx, ny };
}

/**
 * How strongly the bevel bends light at fraction t (0 = rim, 1 = where the bevel meets the flat top). A thick convex rim: the bend is
 * full at the edge and eases out smoothly (inverse smoothstep) across the whole bevel, so the page behind visibly stretches and wraps
 * over a broad band instead of only at the last few pixels.
 */
function bend(t: number): number {
  if (t >= 1) return 0;
  const u = 1 - Math.max(0, t);
  return u * u * (3 - 2 * u);
}

/**
 * The displacement map. Each pixel stores which way, and how far, to look instead: 128 means "stay", above/below means "look that
 * way". At the bevel the look-direction points inward (along the negative surface normal); everywhere it also leans a little toward
 * the centre, which magnifies.
 */
function displacementMap({ w, h, r }: Shape, bezel: number): string {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  const hx = w / 2;
  const hy = h / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hx;
      const py = y + 0.5 - hy;
      const { inside, nx, ny } = edge(px, py, hx, hy, r);
      const m = inside < 0 ? 0 : bend(inside / bezel);
      // pixels to shift, then normalised to the map's range (MAX_SHIFT is a full 127 step)
      const sx = Math.max(-1, Math.min(1, nx * m + (px * ZOOM) / MAX_SHIFT));
      const sy = Math.max(-1, Math.min(1, ny * m + (py * ZOOM) / MAX_SHIFT));
      const i = (y * w + x) * 4;
      img.data[i] = Math.round(128 - 127 * sx);
      img.data[i + 1] = Math.round(128 - 127 * sy);
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

/**
 * The edge-light map, drawn at device resolution so every line stays crisp. No soft shading anywhere: a 1px hairline marks the glass
 * edge (so it holds even on pure white), and light from the top-left gives a sharp line just inside it, brightest where the edge
 * faces the light, a fainter bounce line on the opposite edge, and a thin inner reflection just inside the lit edge.
 */
function specularMap({ w, h, r }: Shape, bezel: number, dpr: number): string {
  const W = Math.round(w * dpr);
  const H = Math.round(h * dpr);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(W, H);
  const hx = w / 2;
  const hy = h / 2;
  const lx = -0.55;
  const ly = -0.835; // direction the light comes from (unit vector, up and to the left)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = (x + 0.5) / dpr - hx;
      const py = (y + 0.5) / dpr - hy;
      const { inside, nx, ny } = edge(px, py, hx, hy, r);
      if (inside < -0.5) continue;
      const cover = Math.min(1, inside + 0.5); // antialiased outer edge
      const facing = nx * lx + ny * ly; // 1 where the edge faces the light, -1 where it faces away
      const key = Math.pow(Math.max(0, facing), 1.2);
      const away = Math.pow(Math.max(0, -facing), 1.2);
      const d = Math.max(0, inside);
      const rim = Math.exp(-d / 0.75); // crisp line right at the edge
      const reflection = Math.exp(-Math.pow((d - 2.6) / 0.9, 2)); // thin second line just inside the lit edge
      // The glass edge itself: a crisp 1px hairline where the rim bends light away (no blur, so it reads as an edge, not a shadow),
      // a touch deeper on the side away from the light. The light line sits just inside it.
      const hair = Math.exp(-Math.pow(d / 0.7, 2)) * (0.1 + 0.08 * away);
      const lit = Math.exp(-Math.pow((d - 1.5) / 0.75, 2));
      const L = Math.min(1, lit * (0.55 + 0.45 * key + 0.3 * away) + 0.28 * reflection * key + 0.4 * rim * key);
      const D = Math.min(1, hair * (1 - L));
      const a = (L + D) * cover;
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = L + D > 0 ? Math.round((255 * L) / (L + D)) : 255;
      img.data[i + 3] = Math.round(255 * Math.min(1, a));
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

// A colour matrix that keeps one channel (and alpha) and zeroes the others.
const keepChannel = (channel: 0 | 1 | 2) =>
  [0, 1, 2]
    .map((row) => [0, 1, 2, 3, 4].map((col) => (row === channel && col === channel ? 1 : 0)).join(" "))
    .concat("0 0 0 1 0")
    .join(" ");

export function LiquidGlass({
  tone,
  className = "",
  children,
  ref,
}: {
  tone: "light" | "dark";
  className?: string;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const id = `lg${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const own = useRef<HTMLDivElement | null>(null);
  const [shape, setShape] = useState<Shape | null>(null);
  const [refract, setRefract] = useState(false);
  const [dpr, setDpr] = useState(1);

  // Hand the element to both our own ref and the caller's.
  const setRefs = useCallback(
    (el: HTMLDivElement | null) => {
      own.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) (ref as { current: HTMLDivElement | null }).current = el;
    },
    [ref],
  );

  useEffect(() => {
    const el = own.current;
    if (!el) return;
    const measure = () => {
      setRefract(supportsRefraction());
      setDpr(Math.min(3, Math.max(1, Math.round((window.devicePixelRatio || 1) * 2) / 2)));
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const w = Math.round(b.width);
      const h = Math.round(b.height);
      const r = Math.min(h / 2, w / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0);
      setShape((cur) => (cur && cur.w === w && cur.h === h && cur.r === r ? cur : { w, h, r }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const bezel = shape ? Math.min(BEZEL, shape.h * 0.36) : BEZEL;
  const map = useMemo(() => (refract && shape ? displacementMap(shape, bezel) : ""), [refract, shape, bezel]);
  const spec = useMemo(() => (shape ? specularMap(shape, bezel, dpr) : ""), [shape, bezel, dpr]);

  const on = !!map && !!shape;
  const style = {
    ...(on ? { backdropFilter: `${FROST} url(#${id})` } : {}),
    ...(spec ? { "--lg-spec-map": `url(${spec})` } : {}),
  } as CSSProperties;
  const S = MAX_SHIFT * 2; // the map moves a pixel by +-(S * 127 / 255), i.e. about MAX_SHIFT

  return (
    <div ref={setRefs} data-tone={tone} data-spec={spec ? "" : undefined} className={`lg-glass ${className}`} style={style}>
      {on && shape && (
        <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: "absolute" }}>
          <filter id={id} x="0" y="0" width={shape.w} height={shape.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={map} x="0" y="0" width={shape.w} height={shape.h} preserveAspectRatio="none" result="map" />
            {([0, 1, 2] as const).map((ch) => (
              <feDisplacementMap key={`d${ch}`} in="SourceGraphic" in2="map" scale={S * DISPERSION[ch]} xChannelSelector="R" yChannelSelector="G" result={`d${ch}`} />
            ))}
            {([0, 1, 2] as const).map((ch) => (
              <feColorMatrix key={`c${ch}`} in={`d${ch}`} type="matrix" values={keepChannel(ch)} result={`c${ch}`} />
            ))}
            <feBlend in="c0" in2="c1" mode="screen" result="rg" />
            <feBlend in="rg" in2="c2" mode="screen" />
          </filter>
        </svg>
      )}
      {children}
    </div>
  );
}
