"use client";

import type Lenis from "lenis";

/**
 * Pause and resume page scrolling for modals, through the site's one Lenis instance (registered by
 * components/motion/smooth-scroll.tsx; absent under reduced motion).
 *
 * The page is held with `overflow: hidden` on <html>, never by moving <body>, so the scroll position is untouched and nothing
 * re-lays out: where a classic scrollbar is showing, `scrollbar-gutter: stable` keeps its space while it is hidden, so the page
 * width (and everything sized from it, such as container-query units) stays identical and ScrollTrigger sees no size change.
 */
let lenis: Lenis | null = null;

export function registerLenis(instance: Lenis | null) {
  lenis = instance;
}

/** Locks scrolling and returns the unlock function. `restore` puts the page back at the exact position it was locked at. */
export function lockScroll(): (restore?: boolean) => void {
  const html = document.documentElement;
  const y = window.scrollY;
  const prev = { overflow: html.style.overflow, gutter: html.style.scrollbarGutter };
  // Reserve the scrollbar's space only when the page actually shows a classic scrollbar; with overlay (or hidden) scrollbars a
  // reserved gutter would itself narrow the page.
  const scrollbar = window.innerWidth - html.clientWidth;
  lenis?.stop();
  if (scrollbar > 0) html.style.scrollbarGutter = "stable";
  html.style.overflow = "hidden";
  return (restore = true) => {
    html.style.overflow = prev.overflow;
    html.style.scrollbarGutter = prev.gutter;
    if (restore && Math.abs(window.scrollY - y) > 0.5) window.scrollTo({ top: y, behavior: "instant" });
    lenis?.start();
  };
}
