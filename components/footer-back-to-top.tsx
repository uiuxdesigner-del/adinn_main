"use client";

/** "Back to top ↑": native smooth scroll (the site's Lenis instance follows native scrolling), instant under reduced motion. */
export function BackToTop({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
      }}
    >
      Back to top <span aria-hidden="true">↑</span>
    </button>
  );
}
