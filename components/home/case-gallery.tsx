"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { lockScroll } from "@/lib/scroll-lock";
import { ENQUIRY_HREF } from "@/lib/navigation";
import { track } from "@/lib/track";
import type { CaseStudy } from "@/lib/cases";
import { CtaLink } from "@/components/cta-link";

/**
 * "Our work": a curved gallery room. The camera is fixed at eye level inside a round, warm-white wall (an inward-facing
 * cylinder). The camera is NOT at the room's centre, so the wall nearest the sides is closer, larger and more turned than the
 * wall straight ahead. The exhibits hang on the wall and the whole ring turns about the room's centre: one continuous angle
 * (theta) drives everything, so size, turn and recession come from real perspective, never from presets.
 *
 * Three.js is loaded on demand, rendering is on demand (nothing runs while the scene is still), and List view is a complete HTML
 * equivalent that is also the fallback when WebGL is unavailable.
 */

type Three = typeof import("three");
type DetailMedia = { src: string; width: number; height: number };

// start fetching the 3D library as soon as this file loads, so the room is ready by the time the section is reached
if (typeof window !== "undefined") void import("three");
type Ctl = { go: (d: number) => void; goTo: (caseIndex: number) => void; pause: (on: boolean) => void; back: () => void; focusFront: () => void };

const RC = 11; // the camera's distance from the corridor's centre of curvature
const RO = 15.5; // outer wall radius
const RI = 6.5;
const YAW = 0.34; // the camera looks this far (radians) to the left, into the bend // inner wall radius
const FLOOR = -2.3;
const TOP = 3.4;
const EYE_Y = 0;
const HANG_Y = 0.15; // the common hanging centreline
const AUTO = 0.03; // radians per second: the slow, steady drift while nobody is touching the gallery
const DRAG_PX = 6; // movement before a press counts as a drag

const label = (c: CaseStudy) => ["Film", ...(c.details.services ?? [])].join(" · ");

export function CaseGallery({ cases }: { cases: CaseStudy[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const ctl = useRef<Ctl | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const unlock = useRef<((restore?: boolean) => void) | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const activeRef = useRef(0);
  const closeButton = useRef<HTMLButtonElement>(null);
  const detailPicture = useRef<HTMLButtonElement>(null);
  const gallerySize = useRef({ width: 0, height: 0 });
  const galleryOpener = useRef<HTMLElement | null>(null);
  const closing = useRef(false);
  const [detailMedia, setDetailMedia] = useState<DetailMedia[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState<number | null>(null);
  const [film, setFilm] = useState<CaseStudy | null>(null);
  const [filmError, setFilmError] = useState(false);

  const openFilm = useCallback(
    (c: CaseStudy, from?: HTMLElement | null) => {
      opener.current = from ?? (document.activeElement as HTMLElement | null) ?? stage.current;
      track("case_film_play", { client: c.client });
      setFilmError(false);
      setFilm(c);
    },
    [],
  );

  // the 3D room
  useEffect(() => {
    if (failed) return;
    const host = view.current;
    const box = stage.current;
    if (!host || !box) return;
    let disposed = false;
    let cleanup = () => {};
    setReady(false);
    (async () => {
      try {
        const THREE = await import("three");
        if (disposed) return;
        const api = await buildRoom(THREE, host, box, cases, activeRef.current, {
          active: (i) => {
            if (i !== activeRef.current) {
              activeRef.current = i;
              setActive(i);
            }
          },
          open: (i) => openFilm(cases[i], box),
          select: () => {
            gallerySize.current = { width: host.clientWidth, height: host.clientHeight };
            galleryOpener.current = document.activeElement as HTMLElement | null;
          },
          media: setDetailMedia,
          size: (width, height) => { gallerySize.current = { width, height }; },
          focus: (i) => { if (i !== null) closing.current = false; setFocused(i); },
          returned: () => {
            closing.current = false;
            const target = galleryOpener.current;
            (target?.isConnected ? target : stage.current)?.focus({ preventScroll: true });
          },
          fail: () => setFailed(true),
        });
        if (disposed) {
          api.dispose();
          return;
        }
        ctl.current = api;
        cleanup = api.dispose;
        setReady(true);
      } catch {
        if (!disposed) setFailed(true);
      }
    })();
    return () => {
      disposed = true;
      ctl.current = null;
      cleanup();
    };
  }, [failed, cases, openFilm]);

  useEffect(() => {
    ctl.current?.pause(film !== null);
  }, [film, ready]);

  useLayoutEffect(() => {
    if (focused === null) return;
    closeButton.current?.focus({ preventScroll: true });
  }, [focused]);

  const closeProject = () => {
    if (closing.current) return;
    closing.current = true;
    ctl.current?.back();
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

  const showList = failed; // the HTML list is the fallback when WebGL is unavailable
  const c = cases[active];

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      <div
        ref={stage}
        id="work-stage"
        data-selected={focused !== null ? "" : undefined}
        role={showList ? undefined : "region"}
        aria-roledescription={showList ? undefined : "carousel"}
        aria-label={showList ? undefined : focused !== null ? `${cases[focused].client}. Select the project image or press Enter to watch its film. Escape returns to the gallery.` : "Client work. Drag, or use the left and right arrow keys, to walk round the gallery."}
        tabIndex={showList ? undefined : 0}
        onKeyDown={(e) => {
          if (showList) return;
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            ctl.current?.go(-1);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            ctl.current?.go(1);
          } else if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
            e.preventDefault();
            if (focused !== null) openFilm(cases[focused], e.currentTarget);
            else ctl.current?.focusFront();
          } else if (e.key === "Escape") {
            if (focused !== null) closeProject();
            else ctl.current?.back();
          }
        }}
        style={{
          position: "relative",
          overflow: focused !== null ? "visible" : "hidden",
          borderRadius: 0,
          background: showList ? "#f4f4f1" : "#e9e9e5",
          flex: showList ? undefined : 1,
          minHeight: showList ? undefined : 480,
          paddingTop: showList ? 190 : undefined,
          touchAction: showList ? undefined : "pan-y",
          cursor: showList ? undefined : "grab",
          userSelect: "none",
          "--project-aspect": focused !== null && detailMedia[focused] ? detailMedia[focused].width / detailMedia[focused].height : 1,
        } as CSSProperties}
      >
        {!showList && (
          <>
            <div ref={view} style={{ position: "absolute", inset: 0, visibility: focused !== null ? "hidden" : "visible", width: focused !== null ? gallerySize.current.width : undefined, height: focused !== null ? gallerySize.current.height : undefined }} />
            {ready && focused !== null && detailMedia[focused] && (
              <div className="gallery-selected-media">
                <button ref={detailPicture} type="button" className="gallery-selected-picture" aria-label={`Watch ${cases[focused].client} film`} onClick={(e) => openFilm(cases[focused], e.currentTarget)}>
                  <Image src={detailMedia[focused].src} alt={cases[focused].client} fill unoptimized sizes="(max-width: 767px) 100vw, 70vw" className="gallery-selected-photo" />
                  {cases[focused].logo && (
                    <span aria-hidden="true" className="gallery-selected-mark" style={{ "--logo-ratio": cases[focused].logo.w / cases[focused].logo.h } as CSSProperties}>
                      <span><Image src={`/clients/${cases[focused].logo.file}.webp`} alt="" fill unoptimized sizes="180px" className="object-contain" /></span>
                    </span>
                  )}
                </button>
                <button ref={closeButton} type="button" className="button-icon gallery-selected-close" aria-label="Close project and return to gallery" onClick={closeProject}>
                  <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20"><path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
                </button>
              </div>
            )}
            {ready && (
              <div aria-live="polite" className="gallery-film-actions">
                <p className="gallery-active-title">{focused !== null ? cases[focused].client : c.client}</p>
                <div className="gallery-action-row" role="group" aria-label="Project actions">
                  <Link href={ENQUIRY_HREF} className="button-pill">Discuss a similar project</Link>
                  <CtaLink href="/work" label="cases_view_all" className="button-pill">See all work</CtaLink>
                </div>
              </div>
            )}
            {ready && focused === null && (
              <>
                <div style={{ position: "absolute", right: 16, bottom: 16, display: "flex", gap: 10 }}>
                  <button type="button" className="button-icon" onClick={() => ctl.current?.go(-1)} aria-label="Previous project" style={arrow}>
                    <Chevron flip />
                  </button>
                  <button type="button" className="button-icon" onClick={() => ctl.current?.go(1)} aria-label="Next project" style={arrow}>
                    <Chevron />
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {showList && (
          <ul style={{ listStyle: "none", margin: 0, padding: "10px 18px 18px", display: "grid", gap: 10 }}>
            {cases.map((k, i) => (
              <li
                key={k.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  flexWrap: "wrap",
                  background: "#fff",
                  borderRadius: 16,
                  padding: 14,
                  boxShadow: i === active ? "0 0 0 2px #111" : "0 0 0 1px rgba(17,17,17,0.08)",
                }}
              >
                <span style={{ display: "grid", placeItems: "center", width: 96, height: 64, flex: "none" }}>
                  {k.logo && (
                    <Image src={`/clients/${k.logo.file}.webp`} alt="" width={k.logo.w} height={k.logo.h} sizes="96px" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                  )}
                </span>
                <span style={{ flex: "1 1 160px" }}>
                  <strong style={{ display: "block", fontWeight: 600 }}>{k.client}</strong>
                  <span style={{ fontSize: 13, color: "#6b6b66" }}>{label(k)}</span>
                </span>
                <span style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="button-pill"
                    onClick={(e) => {
                      setActive(i);
                      activeRef.current = i;
                      openFilm(k, e.currentTarget);
                    }}
                    style={{ letterSpacing: "0.14em", textTransform: "uppercase", border: "1px solid #111" }}
                  >
                    Watch film<span className="sr-only"> : {k.client}</span>
                  </button>
                  <Link href={`/work#${k.id}`} style={{ fontSize: 12, letterSpacing: "0.14em", textTransform: "uppercase", borderBottom: "1px solid rgba(17,17,17,0.4)", padding: "6px 0" }}>
                    Case study<span className="sr-only"> : {k.client}</span>
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        )}
        {failed && (
          <p style={{ margin: 0, padding: "0 18px 16px", fontSize: 13, color: "#6b6b66" }}>The 3D gallery is not available on this device, so the projects are listed here.</p>
        )}
      </div>

      <dialog
        ref={dialog}
        aria-label={film ? `${film.client} campaign film` : "Campaign film"}
        data-lenis-prevent=""
        onClose={() => {
          dialog.current?.querySelector("video")?.pause();
          unlock.current?.(true);
          unlock.current = null;
          setFilm(null);
          const o = opener.current;
          opener.current = null;
          if (o && o.isConnected) o.focus({ preventScroll: true });
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        style={{ margin: "auto", width: "min(92vw, 960px)", border: 0, padding: 0, borderRadius: 16, background: "#111", overflow: "hidden" }}
      >
        {film && (
          <div style={{ position: "relative" }}>
            <video
              key={film.id}
              src={film.video}
              controls
              playsInline
              preload="metadata"
              onError={() => setFilmError(true)}
              style={{ display: "block", width: "100%", aspectRatio: "16 / 9", background: "#000" }}
            />
            {filmError && (
              <p style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", margin: 0, padding: 24, textAlign: "center", color: "#fff", pointerEvents: "none" }}>
                This film could not be loaded right now. Please try again later.
              </p>
            )}
            <button
              type="button"
              className="button-icon"
              onClick={() => dialog.current?.close()}
              aria-label="Close film"
              style={{ position: "absolute", top: 10, right: 10, background: "rgba(255,255,255,0.92)", color: "#111", fontSize: 18, lineHeight: 1 }}
            >
              ×
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ the scene */

type Hooks = {
  active: (caseIndex: number) => void;
  open: (caseIndex: number) => void;
  select: () => void;
  size: (width: number, height: number) => void;
  returned: () => void;
  media: (items: DetailMedia[]) => void;
  focus: (caseIndex: number | null) => void;
  fail: () => void;
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const im = new window.Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error("image"));
    im.src = src;
  });
}

async function buildRoom(THREE: Three, host: HTMLElement, box: HTMLElement, cases: CaseStudy[], start: number, hooks: Hooks) {
  const N = cases.length;
  const SLOTS = N * 4; // the walls are filled all the way round, so each client hangs four times on each
  const STEP = (Math.PI * 2) / SLOTS;
  // the outer-wall angle where the view's centre line meets the wall: the featured exhibit hangs here
  const dx = -Math.sin(YAW);
  const dz = -Math.cos(YAW);
  const tHit = -RC * dx + Math.sqrt((RC * dx) ** 2 - RC * RC + RO * RO);
  const PSI = Math.atan2(tHit * dx + RC, -(tHit * dz));
  const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const maxDpr = window.innerWidth < 700 ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setClearColor(0x12151f, 1);
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 2, 0.1, 120);
  camera.position.set(0, EYE_Y, 0);
  camera.lookAt(-Math.sin(YAW), EYE_Y, -Math.cos(YAW));

  const disposables: { dispose: () => void }[] = [];
  const own = <T extends { dispose: () => void }>(o: T) => {
    disposables.push(o);
    return o;
  };

  // the corridor is a ring-shaped street (two concentric curved walls) round a centre C to the camera's left. The camera stands
  // in the street at radius RC from C; only the exhibits turn round C, because the walls look the same at every angle.
  const room = new THREE.Group();
  room.position.set(-RC, 0, 0);
  scene.add(room);

  const wallH = TOP - FLOOR;
  const walls: InstanceType<Three["Mesh"]>[] = [];
  const shade = (geo: InstanceType<Three["BufferGeometry"]>, floorColours: boolean) => {
    const pos = geo.attributes.position as InstanceType<Three["BufferAttribute"]>;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = floorColours ? FLOOR : pos.getY(i);
      const z = floorColours ? -pos.getY(i) : pos.getZ(i); // the floor ring is built flat in x/y, then laid down
      const d = Math.hypot(x - RC, z);
      let k: number;
      if (floorColours) k = 0.012 + 0.03 * smooth(2, 16, d);
      else k = (0.98 - 0.24 * smooth(3, 28, d)) * (0.78 + 0.22 * smooth(FLOOR, FLOOR + 1.8, y)) * (1 - 0.08 * smooth(1.6, TOP, y));
      col[i * 3] = floorColours ? k : 0.94 * k;
      col[i * 3 + 1] = floorColours ? k : 0.935 * k;
      col[i * 3 + 2] = floorColours ? k * 1.05 : 0.91 * k;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  };
  for (const [r, side] of [
    [RO, THREE.BackSide],
    [RI, THREE.FrontSide],
  ] as const) {
    const g = own(new THREE.CylinderGeometry(r, r, wallH, 200, 20, true));
    g.translate(0, (TOP + FLOOR) / 2, 0);
    shade(g, false);
    const wall = new THREE.Mesh(g, own(new THREE.MeshBasicMaterial({ vertexColors: true, side })));
    walls.push(wall);
    room.add(wall);
  }
  const floorGeo = own(new THREE.RingGeometry(RI - 0.01, RO + 0.01, 200, 8));
  shade(floorGeo, true);
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, FLOOR, 0);
  room.add(new THREE.Mesh(floorGeo, own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))));

  // soft pool of light behind each exhibit
  const glowTex = own(makeTexture(THREE, 256, 384, (g) => {
    g.shadowColor = "#fff";
    g.shadowBlur = 34;
    g.shadowOffsetX = 1000;
    g.fillStyle = "#fff";
    g.beginPath();
    g.roundRect(54 - 1000, 70, 148, 256, 74);
    g.fill();
  }, true));

  await Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 500))]);
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";

  // a curved piece of a wall, in slot space (the slot's wall point lies straight ahead, at -z). On the outer wall we look at
  // its inside; on the inner wall we look at its outside.
  const piece = (w: number, h: number, inner: boolean, off: number, mat: InstanceType<Three["Material"]>, y: number) => {
    const r = inner ? RI + off : RO - off;
    const len = w / r;
    const geo = own(new THREE.CylinderGeometry(r, r, h, 24, 1, true, Math.PI - len / 2, len));
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    return m;
  };
  const prep = (t: InstanceType<Three["Texture"]>, inner: boolean) => {
    if (!inner) {
      // seen from inside the cylinder, u runs right to left; mirror it back
      t.wrapS = THREE.RepeatWrapping;
      t.repeat.x = -1;
      t.offset.x = 1;
    }
    t.needsUpdate = true;
    return t;
  };

  const ring = new THREE.Group();
  room.add(ring);
  const hits: InstanceType<Three["Mesh"]>[] = [];
  const logos = await Promise.all(cases.map((c) => (c.logo ? loadImage(`/clients/${c.logo.file}.webp`).catch(() => null) : Promise.resolve(null))));
  // campaign posters: only used when a real poster file is listed for the case (see lib/cases.ts)
  const posters = await Promise.all(cases.map((c) => (c.poster ? loadImage(c.poster.src).catch(() => null) : Promise.resolve(null))));

  const paintPoster = (g: CanvasRenderingContext2D, idx: number, cw: number, ch: number) => {
    const poster = posters[idx], logo = logos[idx];
    g.fillStyle = "#d9d9d4";
    g.fillRect(0, 0, cw, ch);
    if (poster) {
      const scale = Math.max(cw / poster.naturalWidth, ch / poster.naturalHeight);
      const dw = poster.naturalWidth * scale, dh = poster.naturalHeight * scale;
      g.drawImage(poster, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    }
    if (logo) {
      const bh = ch * 0.15;
      const bw = Math.min(cw * 0.28, bh * logo.naturalWidth / logo.naturalHeight + 44);
      const x = ch * 0.05, y = ch - bh - ch * 0.05;
      g.fillStyle = "#fff";
      g.beginPath(); g.roundRect(x, y, bw, bh, 12); g.fill();
      const scale = Math.min((bw - 40) / logo.naturalWidth, (bh - 26) / logo.naturalHeight);
      g.drawImage(logo, x + (bw - logo.naturalWidth * scale) / 2, y + (bh - logo.naturalHeight * scale) / 2, logo.naturalWidth * scale, logo.naturalHeight * scale);
    }
  };

  // one film card per client, drawn once and hung on both walls: the poster (its own proportions) with a caption underneath
  const marks = cases.map((c, i) => {
    const poster = posters[i];
    const aspect = poster ? Math.min(1.75, Math.max(1.15, poster.naturalWidth / poster.naturalHeight)) : 4 / 3;
    const cw = 1280;
    const ch = Math.round(cw / aspect);
    const tex = own(makeTexture(THREE, cw, ch, (g) => paintPoster(g, i, cw, ch), false, maxAniso));
    const cap = own(makeTexture(THREE, 760, 200, (g) => {
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      g.fillStyle = "#26262a";
      g.font = `600 56px ${font}`;
      g.fillText(c.client, 4, 62);
      if (c.id === "spr-india") {
        g.fillStyle = "#5e5e59";
        g.font = `400 27px ${font}`;
        g.fillText("Out-of-home work strategized and executed by Adinn.", 4, 108);
      }
    }, true, maxAniso));
    return { aspect, tex, cap };
  });
  type Exhibit = {
    mesh: InstanceType<Three["Mesh"]>; slot: number; idx: number; inner: boolean;
    fw: number; fh: number; aspect: number; original: Float32Array; shape: number;
    map: InstanceType<Three["Texture"]>; canvas?: HTMLCanvasElement; texture?: InstanceType<Three["CanvasTexture"]>;
  };
  const exhibits = new Map<InstanceType<Three["Mesh"]>, Exhibit>();
  const outerImages: InstanceType<Three["Mesh"]>[] = [];
  hooks.media(cases.map((c, i) => ({
    src: posters[i] && c.poster ? c.poster.src : (marks[i].tex.image as HTMLCanvasElement).toDataURL(),
    width: posters[i]?.naturalWidth ?? 1280,
    height: posters[i]?.naturalHeight ?? Math.round(1280 / marks[i].aspect),
  })));

  const hang = (parent: InstanceType<Three["Group"]>, idx: number, slotIdx: number, inner: boolean) => {
    const m = marks[idx];
    const maxW = inner ? 2.2 : 3.4;
    const maxH = inner ? 1.4 : 2.4;
    let fw = maxW;
    let fh = fw / m.aspect;
    if (fh > maxH) {
      fh = maxH;
      fw = fh * m.aspect;
    }
    const side = inner ? THREE.FrontSide : THREE.BackSide;
    const mat = (map: InstanceType<Three["Texture"]>, extra: object = {}) =>
      own(new THREE.MeshBasicMaterial({ map: own(prep(map.clone(), inner)), transparent: true, depthWrite: false, side, ...extra }));
    const glow = piece(fw + 1.5, fh + 1.9, inner, 0.012, mat(glowTex, { opacity: 0.95 }), HANG_Y + 0.05);
    glow.renderOrder = 1;
    parent.add(glow);
    const logo = piece(fw, fh, inner, 0.034, mat(m.tex), HANG_Y);
    logo.renderOrder = 3;
    logo.userData.slot = slotIdx;
    parent.add(logo);
    hits.push(logo);
    exhibits.set(logo, {
      mesh: logo, slot: slotIdx, idx, inner, fw, fh,
      aspect: posters[idx] ? posters[idx]!.naturalWidth / posters[idx]!.naturalHeight : m.aspect,
      original: new Float32Array(logo.geometry.attributes.position.array), shape: 0,
      map: (logo.material as InstanceType<Three["MeshBasicMaterial"]>).map!,
    });
    if (!inner) {
      outerImages[slotIdx] = logo;
    }
    const capH = fw * (200 / 760);
    const cap = piece(fw, capH, inner, 0.034, mat(m.cap), HANG_Y - fh / 2 - 0.08 - capH / 2);
    cap.renderOrder = 4;
    parent.add(cap);
  };

  for (let s = 0; s < SLOTS; s++) {
    const outer = new THREE.Group();
    outer.rotation.y = -s * STEP;
    ring.add(outer);
    hang(outer, s % N, s, false);
    const inner = new THREE.Group();
    inner.rotation.y = -(s + 0.5) * STEP;
    ring.add(inner);
    hang(inner, s % N, s, true);
  }

  host.appendChild(canvas);

  /* Gallery motion is unchanged; a single interruptible flight owns all camera contributions while selecting/returning. */
  let theta = PSI - start * STEP;
  let vel = 0;
  let target: number | null = null;
  let pending: number | null = null;
  let drag: { id: number; x0: number; t0: number; moved: boolean; samples: { t: number; x: number }[] } | null = null;
  let k = 0.004;
  let raf = 0, last = 0, width = 0, height = 0, curActive = -1;
  let onScreen = true, paused = false, detailOpen = false;
  let nx = 0, ny = 0, lx = 0, ly = 0;
  let galleryFov = 60;
  let lastViewportTop = host.getBoundingClientRect().top;
  type Pose = { position: InstanceType<Three["Vector3"]>; rotation: InstanceType<Three["Quaternion"]>; fov: number; offset: number; scroll: number };
  type Flight = {
    exhibit: Exhibit; opening: boolean; t0: number; duration: number; scroll: boolean;
    origin: number;
    keys: Pose[]; shapes: { exhibit: Exhibit; from: number; to: number }[];
  };
  let flight: Flight | null = null;
  let selected: Exhibit | null = null;
  let saved: { theta: number; nx: number; ny: number; lx: number; ly: number; rotation: InstanceType<Three["Quaternion"]>; scrollOffset: number } | null = null;
  const point = new THREE.Vector3(), look = new THREE.Vector3();
  const orientation = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  const probe = new THREE.PerspectiveCamera();
  const ease = (u: number) => u * u * (3 - 2 * u);
  const mix = (a: number, b: number, u: number) => a + (b - a) * u;
  const nearestAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const documentTop = () => box.getBoundingClientRect().top + window.scrollY;
  const capture = (): Pose => ({ position: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov, offset: camera.view?.enabled ? camera.view.offsetY / height : 0, scroll: window.scrollY });

  const detailLayout = (aspect: number) => {
    const available = Math.max(120, width - (width < 768 ? 32 : 80));
    const preferred = width < 768 ? available : (Math.min(width, 1360) - 80) * 0.7;
    const fontHeight = Math.min(32, Math.max(24, window.innerWidth * 0.025)) * 1.2;
    const buttons = [...box.querySelectorAll<HTMLElement>('.gallery-action-row a')];
    const rowWidth = buttons.reduce((sum, button) => sum + button.offsetWidth, 12);
    let w = Math.min(preferred, available);
    for (let i = 0; i < 2; i++) {
      const controls = 112 + 14 + fontHeight + 24 + (w >= rowWidth ? 44 : 100) + 40 + 16;
      w = Math.min(w, Math.max(120, window.innerHeight - controls) * aspect);
    }
    box.style.setProperty('--selected-fit-width', `${w}px`);
    return { left: (width - w) / 2, top: 112, width: w, height: w / aspect };
  };

  const planeRadius = (e: Exhibit) => e.inner ? RI + 0.034 : Math.sqrt((RO - 0.034) ** 2 - (e.fw / 2) ** 2);
  const shapePoint = (e: Exhibit, shape: number, i: number, out: InstanceType<Three["Vector3"]>) => {
    const radius = e.inner ? RI + 0.034 : RO - 0.034;
    const flatten = smooth(0, 1, shape);
    const aspect = mix(e.fw / e.fh, e.aspect, flatten);
    const x = e.original[i * 3], y = e.original[i * 3 + 1], z = e.original[i * 3 + 2];
    return out.set(mix(x, radius * Math.asin(x / radius), flatten), y * (e.fw / aspect) / e.fh, mix(z, -planeRadius(e), flatten));
  };
  const setShape = (e: Exhibit, shape: number) => {
    if (shape === e.shape) return;
    e.shape = shape;
    const positions = e.mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) { shapePoint(e, shape, i, point); positions.setXYZ(i, point.x, point.y, point.z); }
    positions.needsUpdate = true;
    e.mesh.geometry.computeBoundingSphere();
    const material = e.mesh.material as InstanceType<Three['MeshBasicMaterial']>;
    if (shape === 0) { material.map = e.map; return; }
    if (Math.abs(e.aspect - e.fw / e.fh) < 0.001) return;
    // Reveal the existing full photo as its crop window changes; never stretch its displayed pixels.
    if (!e.canvas) {
      e.canvas = document.createElement('canvas');
      e.canvas.width = 1280;
      e.canvas.height = Math.ceil(1280 / Math.min(e.aspect, e.fw / e.fh));
      e.texture = own(new THREE.CanvasTexture(e.canvas));
      e.texture.colorSpace = THREE.SRGBColorSpace;
      e.texture.anisotropy = maxAniso;
      prep(e.texture, e.inner);
    }
    const logicalHeight = 1280 / mix(e.fw / e.fh, e.aspect, smooth(0, 1, shape));
    const g = e.canvas.getContext('2d')!;
    g.setTransform(1, 0, 0, e.canvas.height / logicalHeight, 0, 0);
    paintPoster(g, e.idx, 1280, logicalHeight);
    e.texture!.needsUpdate = true;
    material.map = e.texture!;
  };

  const place = (pose: Pose) => {
    camera.position.copy(pose.position);
    camera.quaternion.copy(pose.rotation);
    camera.fov = pose.fov;
    camera.setViewOffset(width, height, 0, pose.offset * height, width, height);
    camera.updateProjectionMatrix();
  };
  const applyGallery = () => {
    ring.rotation.y = -theta;
    const yaw = YAW - lx * 0.08;
    look.set(-Math.sin(yaw) * 12, -ly * 0.06 * 12, -Math.cos(yaw) * 12);
    camera.position.set(0, EYE_Y, 0);
    camera.lookAt(look);
    camera.clearViewOffset();
    camera.fov = galleryFov;
    camera.updateProjectionMatrix();
    const a = ((Math.round((PSI - theta) / STEP) % SLOTS) + SLOTS) % SLOTS;
    if (a % N !== curActive) { curActive = a % N; hooks.active(curActive); }
  };
  const draw = () => { renderer.render(scene, camera); lastViewportTop = host.getBoundingClientRect().top; };
  const invalidate = () => { if (!raf && (onScreen || flight) && !document.hidden) raf = requestAnimationFrame(tick); };

  const endpoint = (e: Exhibit, opening: boolean): Pose => {
    if (!opening) return { position: new THREE.Vector3(0, EYE_Y, 0), rotation: saved!.rotation.clone(), fov: galleryFov, offset: 0, scroll: documentTop() + saved!.scrollOffset };
    const rect = detailLayout(e.aspect);
    const center = e.mesh.localToWorld(new THREE.Vector3(0, 0, -planeRadius(e)));
    const normal = new THREE.Vector3(0, 0, e.inner ? -1 : 1).transformDirection(e.mesh.matrixWorld);
    const tangent = Math.tan(galleryFov * Math.PI / 360);
    const fit = Math.max((e.fw / e.aspect) * height / rect.height, e.fw * width / (rect.width * camera.aspect));
    const distance = Math.min(7.5, fit / (2 * tangent));
    const position = center.clone().addScaledVector(normal, distance);
    orientation.lookAt(position, center, up);
    return { position, rotation: new THREE.Quaternion().setFromRotationMatrix(orientation), fov: Math.atan(fit / (2 * distance)) * 360 / Math.PI, offset: 0.5 - (rect.top + rect.height / 2) / height, scroll: documentTop() };
  };

  const planFlight = (e: Exhibit, opening: boolean, duration = opening ? 1050 : 900) => {
    scene.updateMatrixWorld(true);
    const from = capture(), to = endpoint(e, opening);
    const shapes = [...exhibits.values()].filter(item => item.shape > 0 || item === e).map(exhibit => ({ exhibit, from: exhibit.shape, to: opening && exhibit === e ? 1 : 0 }));
    const selectedShape = shapes.find(item => item.exhibit === e)!;
    const keys: Pose[] = [];
    const targetPoint = new THREE.Vector3(), vertex = new THREE.Vector3();
    const wallRadius = e.inner ? RI + 0.034 : RO - 0.034;
    const centerAt = (shape: number) => targetPoint.set(0, 0, -mix(wallRadius, planeRadius(e), smooth(0, 1, shape))).applyMatrix4(e.mesh.matrixWorld);
    // Describe each endpoint relative to the clicked photo, including where its centre sits on screen.
    const framing = (pose: Pose, shape: number) => {
      const eye = pose.position.clone().sub(centerAt(shape));
      const distance = eye.length();
      const focal = 1 / Math.tan(pose.fov * Math.PI / 360);
      const ray = eye.clone().negate().applyQuaternion(pose.rotation.clone().invert());
      const depth = Math.max(camera.near, -ray.z);
      return {
        bearing: Math.atan2(eye.z, eye.x), elevation: Math.asin(eye.y / distance),
        focal, scale: Math.sqrt(focal / distance), inFront: -ray.z > camera.near,
        screenX: focal * ray.x / depth, screenY: focal * ray.y / depth,
      };
    };
    const start = framing(from, selectedShape.from), end = framing(to, selectedShape.to);
    const turn = nearestAngle(end.bearing - start.bearing);
    const angles = new THREE.Euler(0, 0, 0, 'YXZ');
    const subject = new THREE.Vector3(), ray = new THREE.Vector3();
    const trackSubject = start.inFront && end.inFront;
    // A card can already extend beyond one edge when clicked. Allow that initial overhang on
    // that edge so bringing it into view does not first pull the entire room away from the user.
    const verticalLimit = 1 - 2 * Math.min(96, height * 0.15) / height;
    const limits = { left: 0.98, right: 0.98, top: verticalLimit, bottom: verticalLimit };
    const galleryPose = opening ? from : to;
    if (trackSubject) {
      probe.position.copy(galleryPose.position); probe.quaternion.copy(galleryPose.rotation); probe.updateMatrixWorld(true);
      const focal = opening ? start.focal : end.focal;
      for (let j = 0; j < e.original.length / 3; j++) {
        shapePoint(e, opening ? selectedShape.from : selectedShape.to, j, vertex).applyMatrix4(e.mesh.matrixWorld).applyMatrix4(probe.matrixWorldInverse);
        const scale = focal / Math.max(camera.near, -vertex.z);
        const x = vertex.x * scale / camera.aspect, y = vertex.y * scale + 2 * galleryPose.offset;
        limits.left = Math.max(limits.left, -x); limits.right = Math.max(limits.right, x);
        limits.top = Math.max(limits.top, y); limits.bottom = Math.max(limits.bottom, -y);
      }
    }
    for (let i = 0; i <= 120; i++) {
      const u = i / 120, progress = ease(u);
      const shape = mix(selectedShape.from, selectedShape.to, progress);
      const focal = mix(start.focal, end.focal, progress);
      // Advance by apparent magnification. Equal world-space steps would rush past the wall at the end.
      const distance = focal / mix(start.scale, end.scale, progress) ** 2;
      const bearing = start.bearing + turn * progress, elevation = mix(start.elevation, end.elevation, progress);
      const reach = distance * Math.cos(elevation);
      const center = centerAt(shape);
      const position = new THREE.Vector3(reach * Math.cos(bearing), distance * Math.sin(elevation), reach * Math.sin(bearing)).add(center);
      const radius = Math.hypot(position.x + RC, position.z);
      const clearance = THREE.MathUtils.clamp(radius, RI + camera.near, RO - camera.near) / radius;
      position.x = (position.x + RC) * clearance - RC;
      position.z *= clearance;

      // Keep the project on a continuous screen path while turning. Solve pitch and yaw with a level horizon.
      ray.set(mix(start.screenX, end.screenX, progress) / focal, mix(start.screenY, end.screenY, progress) / focal, -1).normalize();
      subject.subVectors(center, position).normalize();
      const pitch = Math.asin(THREE.MathUtils.clamp(subject.y / Math.hypot(ray.y, ray.z), -1, 1)) - Math.atan2(ray.y, -ray.z);
      const yaw = Math.atan2(-subject.x, -subject.z) - Math.atan2(-ray.x, -(ray.y * Math.sin(pitch) + ray.z * Math.cos(pitch)));
      // A second selection can be behind the saved gallery view. Let it leave the frame on return.
      const rotation = trackSubject ? new THREE.Quaternion().setFromEuler(angles.set(pitch, yaw, 0)) : from.rotation.clone().slerp(to.rotation, progress);
      const offset = mix(from.offset, to.offset, progress);
      let fov = Math.atan(1 / focal) * 360 / Math.PI;
      probe.aspect = camera.aspect; probe.position.copy(position); probe.quaternion.copy(rotation); probe.updateMatrixWorld(true);
      const shift = offset * 2;
      const top = Math.max(0.02, limits.top - shift), bottom = Math.max(0.02, limits.bottom + shift);
      let required = Math.tan(fov * Math.PI / 360);
      for (let j = 0; trackSubject && j < e.original.length / 3; j++) {
        shapePoint(e, shape, j, vertex).applyMatrix4(e.mesh.matrixWorld).applyMatrix4(probe.matrixWorldInverse);
        const depth = Math.max(0.01, -vertex.z);
        const side = vertex.x < 0 ? limits.left : limits.right;
        required = Math.max(required, Math.abs(vertex.x) / depth / (camera.aspect * side), Math.abs(vertex.y) / depth / (vertex.y >= 0 ? top : bottom));
      }
      const gate = opening ? smooth(0, 0.2, u) : smooth(0, 0.2, 1 - u);
      fov = mix(fov, Math.min(170, Math.atan(required) * 360 / Math.PI), gate);
      keys.push({ position, rotation, fov, offset, scroll: mix(from.scroll, to.scroll, progress) });
    }
    keys[0] = from; keys[120] = to;
    flight = { exhibit: e, opening, t0: performance.now(), duration, keys, shapes, scroll: true, origin: documentTop() };
    last = 0;
    invalidate();
  };

  const finishFlight = (completed: Flight) => {
    flight = null;
    if (completed.opening) {
      detailOpen = true;
      hooks.size(width, height);
      hooks.focus(completed.exhibit.idx);
    } else {
      const home = saved!;
      theta = home.theta; nx = home.nx; ny = home.ny; lx = home.lx; ly = home.ly;
      saved = null; selected = null; detailOpen = false;
      applyGallery(); draw(); hooks.returned();
    }
    last = 0;
    invalidate();
  };

  function tick(now: number) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    if (flight) {
      const current = flight, u = reducedMq.matches ? 1 : Math.max(0, Math.min(1, (now - current.t0) / current.duration));
      const key = u * 120, index = Math.min(119, Math.floor(key)), f = key - index;
      const a = current.keys[index], b = current.keys[index + 1];
      for (const item of current.shapes) setShape(item.exhibit, mix(item.from, item.to, ease(u)));
      place({ position: a.position.clone().lerp(b.position, f), rotation: a.rotation.clone().slerp(b.rotation, f), fov: mix(a.fov, b.fov, f), offset: mix(a.offset, b.offset, f), scroll: 0 });
      if (current.scroll) window.scrollTo({ top: mix(a.scroll, b.scroll, f) + documentTop() - current.origin, behavior: 'instant' });
      draw();
      if (u === 1) finishFlight(current); else invalidate();
      return;
    }
    if (detailOpen) { last = 0; return; }
    let moving = false;
    if (Math.abs(nx - lx) > 5e-4 || Math.abs(ny - ly) > 5e-4) {
      const f = 1 - Math.exp(-dt * 5);
      lx += (nx - lx) * f; ly += (ny - ly) * f; moving = true;
    }
    if (drag === null && target !== null) {
      const w = 7.5, n = 4, h = dt / n;
      for (let i = 0; i < n; i++) { vel += (-2 * w * vel - w * w * (theta - target)) * h; theta += vel * h; }
      if (Math.abs(theta - target) < 2e-4 && Math.abs(vel) < 2e-3) {
        theta = target; vel = 0; target = null;
        applyGallery(); draw(); last = 0;
        if (pending !== null) { const p = pending; pending = null; hooks.open(p); }
        invalidate(); return;
      }
      moving = true;
    }
    if (drag === null && target === null && !paused && !reducedMq.matches) { theta -= AUTO * dt; moving = true; }
    applyGallery(); draw();
    if (moving || drag) invalidate(); else last = 0;
  }

  const nearest = () => Math.round((PSI - theta) / STEP);
  const glide = (to: number) => {
    if (reducedMq.matches) { theta = to; vel = 0; target = null; applyGallery(); draw(); }
    else { target = to; invalidate(); }
  };
  const go = (d: number) => {
    if (saved || flight || detailOpen) return;
    pending = null;
    const base = target !== null ? Math.round((PSI - target) / STEP) : nearest();
    glide(PSI - (base + d) * STEP);
  };
  const goTo = (slot: number) => {
    if (saved || flight || detailOpen) return;
    const a = PSI - slot * STEP;
    glide(a + Math.round((theta - a) / (Math.PI * 2)) * Math.PI * 2);
  };
  const approach = (mesh: InstanceType<Three['Mesh']>) => {
    const e = exhibits.get(mesh);
    if (!e || detailOpen || paused) return;
    if (!saved) {
      hooks.select();
      saved = { theta, nx, ny, lx, ly, rotation: camera.quaternion.clone(), scrollOffset: window.scrollY - documentTop() };
    }
    selected = e; target = null; vel = 0; pending = null;
    curActive = e.idx; hooks.active(e.idx);
    planFlight(e, true);
  };
  const back = () => {
    if (!saved || !selected || flight?.opening === false) return;
    if (detailOpen) { detailOpen = false; hooks.focus(null); }
    target = null; vel = 0; pending = null;
    planFlight(selected, false);
  };
  const focusFront = () => approach(outerImages[((nearest() % SLOTS) + SLOTS) % SLOTS]);

  const fit = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const resized = width !== w || height !== h;
    if (resized && flight?.scroll) window.scrollBy({ top: host.getBoundingClientRect().top - lastViewportTop, behavior: 'instant' });
    width = w; height = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2)); // follows browser zoom
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    galleryFov = camera.aspect >= 1.3 ? 60 : 60 - Math.min(14, (1.3 - camera.aspect) * 26);
    const pxPerUnit = h / (2 * 9 * Math.tan(galleryFov * Math.PI / 360));
    k = 1 / (RC * pxPerUnit);
    if (resized && selected && saved) {
      if (detailOpen) { place(endpoint(selected, true)); draw(); }
      else if (flight) planFlight(selected, flight.opening, Math.max(350, flight.duration - (performance.now() - flight.t0)));
    } else if (!saved) { applyGallery(); draw(); }
  };
  const ro = new ResizeObserver(fit);
  ro.observe(host);
  fit();
  const resize = () => {
    if (flight?.scroll) window.scrollBy({ top: host.getBoundingClientRect().top - lastViewportTop, behavior: 'instant' });
    if (detailOpen) {
      host.style.width = `${box.clientWidth}px`; host.style.height = `${Math.max(480, window.innerHeight)}px`;
      hooks.size(box.clientWidth, Math.max(480, window.innerHeight));
    }
    fit();
  };
  window.addEventListener('resize', resize);
  const onWheel = () => { if (flight) flight.scroll = false; };
  box.addEventListener('wheel', onWheel, { passive: true });


  const io = new IntersectionObserver((e) => {
    onScreen = e[0]?.isIntersecting ?? true;
    if (onScreen || flight) invalidate();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
  });
  io.observe(host);
  const onVis = () => {
    if (!document.hidden) invalidate();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
  };
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e: Event) => {
    e.preventDefault();
    hooks.fail();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  // pointer
  const ray = new THREE.Raycaster();
  const pick = (cx: number, cy: number) => {
    const r = host.getBoundingClientRect();
    const v = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1));
    ray.setFromCamera(v, camera);
    const hit = ray.intersectObjects([...hits, ...walls], false)[0];
    return hit && exhibits.has(hit.object as InstanceType<Three['Mesh']>) ? hit.object as InstanceType<Three['Mesh']> : null;
  };
  const onDown = (e: PointerEvent) => {
    if (detailOpen) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    drag = { id: e.pointerId, x0: e.clientX, t0: theta, moved: false, samples: [{ t: e.timeStamp, x: e.clientX }] };
    try {
      box.setPointerCapture(e.pointerId);
    } catch {}
    box.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  };
  const onMove = (e: PointerEvent) => {
    if (flight || detailOpen) {
      if (drag && drag.id === e.pointerId && Math.abs(e.clientX - drag.x0) > DRAG_PX) drag.moved = true;
      return;
    }
    if (e.pointerType === "mouse" && !reducedMq.matches) {
      const r = host.getBoundingClientRect();
      nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
      invalidate();
    }
    if (!drag) {
      if (e.pointerType === "mouse") box.style.cursor = pick(e.clientX, e.clientY) === null ? "grab" : "pointer";
      return;
    }
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (!drag.moved && Math.abs(dx) > DRAG_PX) {
      drag.moved = true;
      target = null;
      pending = null;
      vel = 0;
      box.style.cursor = "grabbing";
    }
    if (!drag.moved) return;
    theta = drag.t0 + dx * k;
    drag.samples.push({ t: e.timeStamp, x: e.clientX });
    while (drag.samples.length > 2 && e.timeStamp - drag.samples[0].t > 100) drag.samples.shift();
    invalidate();
  };
  const onUp = (e: PointerEvent, cancelled: boolean) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    try {
      box.releasePointerCapture(e.pointerId);
    } catch {}
    box.style.cursor = "grab";
    if (!d.moved) {
      if (cancelled) return;
      const s = pick(e.clientX, e.clientY);
      if (s !== null) approach(s);
      return;
    }
    if (saved || flight || detailOpen) return;
    let v = 0;
    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    if (!cancelled && b.t > a.t) v = ((b.x - a.x) / (b.t - a.t)) * 1000 * k; // rad/s
    const reach = Math.max(-4 * STEP, Math.min(4 * STEP, v * 0.2));
    vel = 0;
    glide(PSI - Math.round((PSI - (theta + (reducedMq.matches ? 0 : reach))) / STEP) * STEP);
  };
  const pointerUp = (e: PointerEvent) => onUp(e, false);
  const pointerCancel = (e: PointerEvent) => onUp(e, true);
  const noDrag = (e: Event) => e.preventDefault();
  const onLeave = () => {
    if (saved || flight || detailOpen) return;
    nx = 0;
    ny = 0;
    invalidate();
  };
  box.addEventListener("pointerleave", onLeave);
  box.addEventListener("pointerdown", onDown);
  box.addEventListener("pointermove", onMove);
  box.addEventListener("pointerup", pointerUp);
  box.addEventListener("pointercancel", pointerCancel);
  box.addEventListener("dragstart", noDrag);

  applyGallery();
  draw();
  invalidate();

  return {
    back,
    focusFront,
    pause: (on: boolean) => {
      paused = on;
      if (!on) invalidate();
    },
    go,
    goTo: (i: number) => goTo(i),
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('resize', resize);
      box.removeEventListener('wheel', onWheel);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      box.removeEventListener("pointerdown", onDown);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerup", pointerUp);
      box.removeEventListener("pointercancel", pointerCancel);
      box.removeEventListener("dragstart", noDrag);
      box.removeEventListener("pointerleave", onLeave);
      box.style.cursor = "grab";
      scene.traverse((o) => {
        const m = (o as InstanceType<Three["Mesh"]>).material as InstanceType<Three["MeshBasicMaterial"]> | undefined;
        if (m && !Array.isArray(m)) m.map?.dispose();
      });
      for (const d of disposables) d.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      void width;
      void height;
    },
  };
}

function makeTexture(
  THREE: Three,
  w: number,
  h: number,
  paint: (g: CanvasRenderingContext2D) => void,
  alphaOnly = false,
  aniso = 1,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  if (alphaOnly) g.clearRect(0, 0, w, h);
  paint(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const arrow: CSSProperties = {
  background: "rgba(80,80,84,0.85)",
  color: "#fff",
  cursor: "pointer",
};

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
