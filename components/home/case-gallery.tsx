"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { lockScroll } from "@/lib/scroll-lock";
import { ENQUIRY_HREF } from "@/lib/navigation";
import { track } from "@/lib/track";
import type { CaseStudy } from "@/lib/cases";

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
          focus: (i) => setFocused(i),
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
        role={showList ? undefined : "region"}
        aria-roledescription={showList ? undefined : "carousel"}
        aria-label={showList ? undefined : "Client work. Drag, or use the left and right arrow keys, to walk round the gallery."}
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
            ctl.current?.focusFront();
          } else if (e.key === "Escape") {
            ctl.current?.back();
          }
        }}
        style={{
          position: "relative",
          overflow: "hidden",
          borderRadius: 0,
          background: showList ? "#f4f4f1" : "#e9e9e5",
          flex: showList ? undefined : 1,
          minHeight: showList ? undefined : 480,
          paddingTop: showList ? 190 : undefined,
          touchAction: showList ? undefined : "pan-y",
          cursor: showList ? undefined : "grab",
          userSelect: "none",
        }}
      >
        {!showList && (
          <>
            <div ref={view} style={{ position: "absolute", inset: 0 }} />
            {ready && focused === null && (
              <>
                <div
                  aria-live="polite"
                  className="gallery-film-actions"
                  style={{ position: "absolute", left: 0, right: 0, textAlign: "center", color: "#fff", pointerEvents: "none" }}
                >
                  <p style={{ margin: "0 0 6px", fontSize: "1.25rem", fontWeight: 600, letterSpacing: "-0.01em" }}>{c.client}</p>
                  <button
                    type="button"
                    className="button-pill"
                    onClick={(e) => openFilm(c, e.currentTarget)}
                    style={{ pointerEvents: "auto", color: "#fff", letterSpacing: "0.16em", textTransform: "uppercase", border: "1px solid #fff" }}
                  >
                    Watch film
                  </button>
                </div>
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
            {ready && focused !== null && (
              <>
                <button
                  type="button"
                  className="button-pill"
                  onClick={() => ctl.current?.back()}
                  style={{ position: "absolute", top: 96, left: 16, zIndex: 5, letterSpacing: "0.12em", textTransform: "uppercase", background: "rgba(24,24,28,0.82)", color: "#fff" }}
                >
                  <span aria-hidden="true">← </span>Back to gallery
                </button>
                <div
                  role="group"
                  className="gallery-film-actions"
                  data-focused=""
                  aria-label={`${cases[focused].client} details`}
                  style={{ position: "absolute", left: 0, right: 0, display: "grid", justifyItems: "center", gap: 8, padding: "0 16px", textAlign: "center", color: "#fff" }}
                >
                  <p style={{ margin: 0, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px 22px" }}>
                    <button
                      type="button"
                      className="button-pill"
                      onClick={(e) => openFilm(cases[focused], e.currentTarget)}
                      style={{ color: "#fff", letterSpacing: "0.16em", textTransform: "uppercase", border: "1px solid #fff" }}
                    >
                      Watch film
                    </button>
                    <Link href={ENQUIRY_HREF} style={{ color: "#fff", fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase", borderBottom: "1px solid rgba(255,255,255,0.55)", padding: "6px 0" }}>
                      Discuss a similar project
                    </Link>
                  </p>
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

type Hooks = { active: (caseIndex: number) => void; open: (caseIndex: number) => void; focus: (caseIndex: number | null) => void; fail: () => void };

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
    room.add(new THREE.Mesh(g, own(new THREE.MeshBasicMaterial({ vertexColors: true, side }))));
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

  // one film card per client, drawn once and hung on both walls: the poster (its own proportions) with a caption underneath
  const marks = cases.map((c, i) => {
    const poster = posters[i];
    const logo = logos[i];
    const aspect = poster ? Math.min(1.75, Math.max(1.15, poster.naturalWidth / poster.naturalHeight)) : 4 / 3;
    const cw = 1280;
    const ch = Math.round(cw / aspect);
    const tex = own(makeTexture(THREE, cw, ch, (g) => {
      g.fillStyle = "#d9d9d4";
      g.fillRect(0, 0, cw, ch);
      if (poster) {
        // fill the card without stretching: scale to cover, centred
        const k = Math.max(cw / poster.naturalWidth, ch / poster.naturalHeight);
        const dw = poster.naturalWidth * k;
        const dh = poster.naturalHeight * k;
        g.drawImage(poster, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      }
      if (logo) {
        // the client's logo as a small identifier in the corner
        const bh = ch * 0.15;
        const bw = Math.min(cw * 0.28, (bh * logo.naturalWidth) / logo.naturalHeight + 44);
        const x = ch * 0.05;
        const y = ch - bh - ch * 0.05;
        g.fillStyle = "#fff";
        g.beginPath();
        g.roundRect(x, y, bw, bh, 12);
        g.fill();
        const k = Math.min((bw - 40) / logo.naturalWidth, (bh - 26) / logo.naturalHeight);
        g.drawImage(logo, x + (bw - logo.naturalWidth * k) / 2, y + (bh - logo.naturalHeight * k) / 2, logo.naturalWidth * k, logo.naturalHeight * k);
      }
    }, false, maxAniso));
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
  const outerGroup: InstanceType<Three["Group"]>[] = [];
  const dim: { fw: number; fh: number }[] = [];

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
      own(new THREE.MeshBasicMaterial({ map: prep(map.clone(), inner), transparent: true, depthWrite: false, side, ...extra }));
    const glow = piece(fw + 1.5, fh + 1.9, inner, 0.012, mat(glowTex, { opacity: 0.95 }), HANG_Y + 0.05);
    glow.renderOrder = 1;
    parent.add(glow);
    const logo = piece(fw, fh, inner, 0.034, mat(m.tex), HANG_Y);
    logo.renderOrder = 3;
    logo.userData.slot = slotIdx;
    parent.add(logo);
    hits.push(logo);
    if (!inner) {
      outerGroup[slotIdx] = parent;
      dim[slotIdx] = { fw, fh };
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

  /* ---- motion: one angle, theta (ring.rotation.y = -theta so a slot at slot-angle phi sits at phi + theta round the wall) ---- */
  let theta = PSI - start * STEP;
  let vel = 0;
  let target: number | null = null;
  let pending: number | null = null;
  let drag: { id: number; x0: number; t0: number; moved: boolean; samples: { t: number; x: number }[] } | null = null;
  let k = 0.004; // radians of turn per pixel of drag
  let raf = 0;
  let last = 0;
  let onScreen = true;
  let width = 0;
  let height = 0;
  let curActive = -1;
  let paused = false;
  // close-up: `close` runs 0 (standing in the room) .. 1 (standing in front of the chosen card); it drives the camera, the
  // turn of the ring and the cursor sway together, so dragging, momentum, approaching and returning share one controller
  let close = 0;
  let anim: { from: number; to: number; t0: number; dur: number } | null = null;
  let focusIdx = -1;
  let thetaT = 0;
  const camClose = new THREE.Vector3();
  const lookClose = new THREE.Vector3();
  const roomPt = new THREE.Vector3();
  const lookPt = new THREE.Vector3();
  const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

  // the view follows the cursor a little: it eases towards where the pointer is, then back to centre when it leaves
  let nx = 0;
  let ny = 0;
  let lx = 0;
  let ly = 0;
  const aim = () => {
    const sway = 1 - close;
    const yaw = YAW - lx * 0.16 * sway;
    roomPt.set(-Math.sin(yaw) * 12, -ly * 0.12 * sway * 12, -Math.cos(yaw) * 12);
    lookPt.copy(roomPt).lerp(lookClose, close);
    camera.position.set(camClose.x * close, EYE_Y + (camClose.y - EYE_Y) * close, camClose.z * close);
    camera.lookAt(lookPt);
  };
  const apply = () => {
    const shown = theta + (thetaT - theta) * close;
    ring.rotation.y = -shown;
    aim();
    const a = ((Math.round((PSI - shown) / STEP) % SLOTS) + SLOTS) % SLOTS;
    if (a % N !== curActive) {
      curActive = a % N;
      hooks.active(curActive);
    }
  };
  const draw = () => {
    renderer.render(scene, camera);
  };
  const invalidate = () => {
    if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const settle = () => {
    if (pending !== null) {
      const p = pending;
      pending = null;
      hooks.open(p);
    }
  };
  function tick(now: number) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    let moving = false;
    if (anim) {
      const u = Math.min(1, (now - anim.t0) / anim.dur);
      close = anim.from + (anim.to - anim.from) * ease(u);
      moving = true;
      if (u >= 1) {
        close = anim.to;
        const done = anim.to;
        anim = null;
        if (done === 1) hooks.focus(focusIdx);
      }
    }
    if (Math.abs(nx - lx) > 5e-4 || Math.abs(ny - ly) > 5e-4) {
      const f = 1 - Math.exp(-dt * 5);
      lx += (nx - lx) * f;
      ly += (ny - ly) * f;
      moving = true;
    }
    if (drag === null && target !== null) {
      // critically damped glide to the target: no overshoot, no bounce
      const w = 7.5;
      const n = 4;
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        vel += (-2 * w * vel - w * w * (theta - target)) * h;
        theta += vel * h;
      }
      if (Math.abs(theta - target) < 2e-4 && Math.abs(vel) < 2e-3) {
        theta = target;
        vel = 0;
        target = null;
        apply();
        draw();
        last = 0;
        settle();
        invalidate();
        return;
      }
      moving = true;
    }
    if (drag === null && target === null && close === 0 && !anim && !paused && !reducedMq.matches) {
      theta -= AUTO * dt; // linear drift
      moving = true;
    }
    apply();
    draw();
    if (moving || drag) invalidate();
    else last = 0;
  }

  const nearest = () => Math.round((PSI - theta) / STEP);
  const glide = (to: number) => {
    if (reducedMq.matches) {
      theta = to;
      vel = 0;
      target = null;
      apply();
      draw();
      settle();
    } else {
      target = to;
      invalidate();
    }
  };
  const go = (d: number) => {
    if (close > 0 || anim) return;
    pending = null;
    const base = target !== null ? Math.round((PSI - target) / STEP) : nearest();
    glide(PSI - (base + d) * STEP);
  };
  const goTo = (slot: number) => {
    const a = PSI - slot * STEP;
    glide(a + Math.round((theta - a) / (Math.PI * 2)) * Math.PI * 2);
  };

  // walk up to the outer-wall card of slot `s`: turn the ring to bring it in front while the camera walks to a spot that fits it
  const approach = (s: number) => {
    if (close > 0 || anim || drag) return;
    target = null;
    vel = 0;
    pending = null;
    const a = PSI - s * STEP;
    thetaT = a + Math.round((theta - a) / (Math.PI * 2)) * Math.PI * 2;
    const keep = ring.rotation.y;
    ring.rotation.y = -thetaT;
    ring.updateMatrixWorld(true);
    const { fw, fh } = dim[s];
    const P = outerGroup[s].localToWorld(new THREE.Vector3(0, HANG_Y, -(RO - 0.034)));
    ring.rotation.y = keep;
    ring.updateMatrixWorld(true);
    // face the card squarely: stand on its normal (pointing at the room's centre), far enough to fit it and its caption
    const nxv = -RC - P.x;
    const nzv = -P.z;
    const nl = Math.hypot(nxv, nzv) || 1;
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const dist = Math.max((fh * 1.9) / 2 / t, (fw * 1.3) / 2 / (t * camera.aspect), 1.6);
    camClose.set(P.x + (nxv / nl) * dist, HANG_Y, P.z + (nzv / nl) * dist);
    lookClose.set(P.x, P.y - fh * 0.12, P.z);
    focusIdx = s % N;
    if (reducedMq.matches) {
      close = 1;
      apply();
      draw();
      hooks.focus(focusIdx);
      return;
    }
    anim = { from: 0, to: 1, t0: performance.now(), dur: 1100 };
    invalidate();
  };
  const back = () => {
    if (close === 0 && !anim) return;
    if (anim && anim.to === 0) return;
    hooks.focus(null);
    if (reducedMq.matches) {
      anim = null;
      close = 0;
      apply();
      draw();
      invalidate();
      return;
    }
    anim = { from: close, to: 0, t0: performance.now(), dur: 900 };
    invalidate();
  };
  const focusFront = () => approach(((nearest() % SLOTS) + SLOTS) % SLOTS);

  // sizing
  const fit = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect >= 1.3 ? 60 : 60 - Math.min(14, (1.3 - aspect) * 26);
    camera.updateProjectionMatrix();
    // turn per pixel: a wall point about 1.1 R away moves one pixel for this many radians
    const pxPerUnit = h / (2 * 9 * Math.tan((camera.fov * Math.PI) / 360));
    k = 1 / (RC * pxPerUnit);
    apply();
    draw();
  };
  const ro = new ResizeObserver(fit);
  ro.observe(host);
  fit();

  const io = new IntersectionObserver((e) => {
    onScreen = e[0]?.isIntersecting ?? true;
    if (onScreen) invalidate();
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
    const hit = ray.intersectObjects(hits, false)[0];
    return hit ? (hit.object.userData.slot as number) : null;
  };
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    drag = { id: e.pointerId, x0: e.clientX, t0: theta, moved: false, samples: [{ t: e.timeStamp, x: e.clientX }] };
    try {
      box.setPointerCapture(e.pointerId);
    } catch {}
    box.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  };
  const onMove = (e: PointerEvent) => {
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
      if (close > 0 || anim) back();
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
      if (s !== null && close === 0 && !anim) approach(s);
      return;
    }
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

  apply();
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
