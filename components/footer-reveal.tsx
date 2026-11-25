"use client";

import { useEffect, useRef } from "react";

/**
 * Drives the footer's colour spotlight. The footer shows a grey picture with the same picture in colour on top, visible only
 * inside a soft circle that follows the mouse (CSS mask; this file only writes the circle's centre to --fx/--fy and flags
 * `data-spot` while a mouse is over the footer). The circle grows and shrinks through a CSS transition. Touch screens and
 * keyboard focus are handled in footer.css, and reduced motion moves the circle without easing.
 */
export function FooterReveal() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = marker.current?.closest<HTMLElement>(".ft");
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;

    const paint = () => {
      raf = 0;
      const k = reduced.matches ? 1 : 0.22;
      x += (tx - x) * k;
      y += (ty - y) * k;
      root.style.setProperty("--fx", `${x.toFixed(1)}px`);
      root.style.setProperty("--fy", `${y.toFixed(1)}px`);
      if (Math.abs(tx - x) > 0.4 || Math.abs(ty - y) > 0.4) raf = requestAnimationFrame(paint);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = root.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
      if (!root.hasAttribute("data-spot")) {
        x = tx;
        y = ty;
        root.setAttribute("data-spot", "");
      }
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const leave = () => root.removeAttribute("data-spot");

    root.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      if (raf) cancelAnimationFrame(raf);
      root.removeAttribute("data-spot");
    };
  }, []);

  return <span ref={marker} hidden />;
}
