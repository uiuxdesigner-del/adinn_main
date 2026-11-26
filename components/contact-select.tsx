"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

export type SelectOption = { value: string; label: string };

const ITEM_H = 44; // option height (px), mirrored in enquiry-contact.css
const PAD = 6; // menu inner padding (px)
const GAP = 8; // gap between the field and the menu (px)
const EDGE = 16; // keep the menu this far from the window edges (px)
const ANIM_MS = 260;

/**
 * Accessible select for the Contact page (WAI-ARIA "select-only combobox"): a button that owns a listbox. Focus stays on the
 * button and the highlighted option is announced through aria-activedescendant, so closing never has to move focus back.
 * Keyboard: Up/Down/Home/End move, Enter/Space choose, Escape and Tab close, typing jumps to a matching option.
 * The menu reveals with a clip + short slide (no fading), opens upwards when there is more room above, and scrolls inside
 * itself when it does not fit.
 */
export function ContactSelect({
  id,
  name,
  value,
  options,
  onChange,
}: {
  id: string;
  name: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}) {
  const listId = useId();
  const optId = (i: number) => `${listId}-opt-${i}`;
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false); // logical state (aria-expanded)
  const [mounted, setMounted] = useState(false); // the menu is in the DOM (stays during the closing animation)
  const [shown, setShown] = useState(false); // the menu is revealed (drives the CSS transition)
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<{ up: boolean; max: number }>({ up: false, max: 320 });
  const typed = useRef({ text: "", at: 0 });
  const closeTimer = useRef(0);

  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const selected = options[selectedIndex];

  const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Decide whether the menu fits below the field, or should open upwards, and how tall it may be. */
  const measure = useCallback(() => {
    const b = button.current?.getBoundingClientRect();
    if (!b) return;
    const natural = options.length * ITEM_H + PAD * 2;
    const below = window.innerHeight - b.bottom - GAP - EDGE;
    const above = b.top - GAP - EDGE - 72; // leave the floating header clear
    const up = below < Math.min(natural, 240) && above > below;
    setPlace({ up, max: Math.max(160, Math.min(natural, up ? above : below)) });
  }, [options.length]);

  const show = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    measure();
    setActive(selectedIndex);
    setOpen(true);
    setMounted(true);
  }, [measure, selectedIndex]);

  const hide = useCallback(() => {
    setOpen(false);
    setShown(false);
    window.clearTimeout(closeTimer.current);
    // remove the menu once the reverse animation has played (at once under reduced motion)
    closeTimer.current = window.setTimeout(() => setMounted(false), reduced() ? 0 : ANIM_MS + 20);
  }, []);

  // reveal on the frame after mounting, so the transition runs from the closed state
  useLayoutEffect(() => {
    if (!mounted || !open) return;
    const raf = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(raf);
  }, [mounted, open]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // outside press closes; resizing or scrolling the page re-measures
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) hide();
    };
    const onResize = () => measure();
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onResize);
    };
  }, [open, hide, measure]);

  // keep the highlighted option visible inside the menu (never scrolls the page)
  useEffect(() => {
    const l = list.current;
    if (!open || !l) return;
    const top = PAD + active * ITEM_H;
    if (top < l.scrollTop) l.scrollTop = top - PAD;
    else if (top + ITEM_H > l.scrollTop + l.clientHeight) l.scrollTop = top + ITEM_H - l.clientHeight + PAD;
  }, [active, open, mounted]);

  const choose = (i: number) => {
    const o = options[i];
    if (o && o.value !== value) onChange(o.value);
    hide();
    button.current?.focus({ preventScroll: true });
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        show();
        setActive(e.key === "Home" ? 0 : last);
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => Math.min(last, a + 1));
        return;
      case "ArrowUp":
        e.preventDefault();
        if (e.altKey) choose(active);
        else setActive((a) => Math.max(0, a - 1));
        return;
      case "Home":
      case "PageUp":
        e.preventDefault();
        setActive(0);
        return;
      case "End":
      case "PageDown":
        e.preventDefault();
        setActive(last);
        return;
      case "Enter":
      case " ":
        e.preventDefault();
        choose(active);
        return;
      case "Escape":
        e.preventDefault();
        hide();
        return;
      case "Tab":
        hide();
        return;
    }
    // type to jump to an option
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      typed.current.text = (now - typed.current.at > 600 ? "" : typed.current.text) + e.key.toLowerCase();
      typed.current.at = now;
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
    }
  };

  return (
    <div ref={wrap} className="ct-sel" data-open={open ? "" : undefined}>
      <input type="hidden" name={name} value={value} />
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optId(active) : undefined}
        className="ct-field ct-sel-trigger"
        onClick={() => (open ? hide() : show())}
        onKeyDown={onKey}
      >
        <span className="ct-sel-value">{selected?.label}</span>
        <svg className="ct-sel-chevron" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {mounted && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-labelledby={id}
          tabIndex={-1}
          data-lenis-prevent=""
          data-up={place.up ? "" : undefined}
          data-shown={shown ? "" : undefined}
          className="ct-menu"
          style={{ maxHeight: place.max }}
        >
          {options.map((o, i) => {
            const isSel = i === selectedIndex;
            return (
              <li
                key={o.value}
                id={optId(i)}
                role="option"
                aria-selected={isSel}
                data-active={i === active ? "" : undefined}
                className="ct-item"
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()} // keep focus on the button
                onClick={() => choose(i)}
              >
                <span>{o.label}</span>
                {isSel && (
                  <svg className="ct-item-check" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
                    <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
