"use client";

import { useEffect, useRef, useState } from "react";
import { lockScroll } from "@/lib/scroll-lock";
import { track } from "@/lib/track";

/**
 * "Watch film": opens the campaign film in a modal dialog (same behaviour as the work gallery's film dialog): native <dialog>
 * for focus trapping and Escape, visible close button, controls, no autoplay, pause on close, scrolling locked while open and
 * focus returned to the button on close. The film is requested only when the visitor opens it.
 */
export function FilmDialog({ src, client, className = "" }: { src: string; client: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const unlock = useRef<((restore?: boolean) => void) | null>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!open || !d || d.open) return;
    unlock.current = lockScroll();
    d.showModal();
  }, [open]);
  useEffect(
    () => () => {
      unlock.current?.(false);
    },
    [],
  );

  return (
    <>
      <button
        ref={opener}
        type="button"
        className={className}
        onClick={() => {
          setFailed(false);
          setOpen(true);
          track("case_film_play", { client });
        }}
      >
        Watch film
      </button>
      <dialog
        ref={dialog}
        aria-label={`${client} campaign film`}
        data-lenis-prevent=""
        onClose={() => {
          dialog.current?.querySelector("video")?.pause();
          unlock.current?.(true);
          unlock.current = null;
          setOpen(false);
          opener.current?.focus({ preventScroll: true });
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        className="m-auto w-[min(92vw,960px)] overflow-hidden rounded-2xl border-0 bg-[#111] p-0"
      >
        {open && (
          <div className="relative">
            <video
              src={src}
              controls
              playsInline
              preload="metadata"
              onError={() => setFailed(true)}
              className="block aspect-video w-full bg-black"
            />
            {failed && (
              <p className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-white">
                This film could not be loaded right now. Please try again later.
              </p>
            )}
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close film"
              className="absolute right-3 top-3 grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-white/90 text-lg leading-none text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              ×
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
