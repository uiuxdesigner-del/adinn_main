"use client";

import { useEffect, useRef } from "react";

/**
 * GlassTileBackground: an original, decorative WebGL background of thick frosted-glass tiles on a diagonal floor.
 * One InstancedMesh (one draw call) of bevelled rounded slabs, a custom shader for the light and the pointer / ripple / intro
 * motion (all computed on the GPU from uniforms, so React never updates per frame), one renderer, three.js loaded on demand.
 *
 * Units. One tile = 1 world unit. All values below are visual tuning controls:
 *  grid            half-size of the tile field: (2 * grid + 1)^2 positions, so the field runs past every edge of a wide banner
 *  gap             space between neighbouring slabs, in tiles
 *  thickness       slab height (top face to underside), in tiles
 *  radius          corner radius of the slab outline, in tiles
 *  bevel           width and height of the rounded edge, in tiles (counted inside thickness and the slab outline)
 *  density         share of grid positions that hold a slab (the rest are gaps)
 *  scatter         0..1, how far each slab is nudged off its grid position (up to scatter * gap / 2)
 *  heightVariance  random rest-height spread, in tiles
 *  angle           yaw of the whole floor and each slab, in degrees (45 = diagonal)
 *  tilt            camera elevation above the floor, in degrees (44 = looking down at roughly 44 degrees)
 *  perspective     camera vertical field of view, in degrees
 *  zoom            1 frames ~2.5 tiles of floor height; larger values zoom in
 *  lights          number of drifting light sources under the floor (1..4)
 *  lightIntensity, lightSize   brightness and falloff radius of those lights
 *  edgeGlow        brightness of the bevels near a light
 *  rim             brightness of the grazing-angle (fresnel) edge light
 *  frost, grain    strength of the frosted texture on lit faces / of the fixed fine grain
 *  fog             how quickly distant tiles fall into the background
 *  speed           how fast the lights drift (0 holds them still)
 *  interactive     pointer lift and lean (hover devices only)
 *  lift, lean      strength of that lift and lean
 *  ripple          click ripple
 *  intro           front-to-back settle, once, when first visible
 *  seed            seed for gaps, nudges and heights (the layout is identical on every render)
 *
 * It fills its parent (which must be `position: relative` and clip its own corners) and listens to pointer events on that parent,
 * so links and buttons inside the parent keep working. It never captures wheel or touch scrolling.
 */
export type GlassTileConfig = {
  grid: number;
  gap: number;
  thickness: number;
  radius: number;
  bevel: number;
  density: number;
  scatter: number;
  heightVariance: number;
  angle: number;
  tilt: number;
  perspective: number;
  zoom: number;
  lights: number;
  lightIntensity: number;
  lightSize: number;
  edgeGlow: number;
  rim: number;
  frost: number;
  grain: number;
  fog: number;
  speed: number;
  interactive: boolean;
  lift: number;
  lean: number;
  ripple: boolean;
  intro: boolean;
  seed: number;
};

export const defaultGlassTileConfig: GlassTileConfig = {
  grid: 16,
  gap: 0.06,
  thickness: 0.12,
  radius: 0.07,
  bevel: 0.025,
  density: 0.94,
  scatter: 0.9,
  heightVariance: 0.08,
  angle: 45,
  tilt: 44,
  perspective: 24,
  zoom: 1,
  lights: 4,
  lightIntensity: 1,
  lightSize: 1,
  edgeGlow: 1,
  rim: 1,
  frost: 0.5,
  grain: 0.3,
  fog: 0.7,
  speed: 1,
  interactive: true,
  lift: 1,
  lean: 1,
  ripple: true,
  intro: true,
  seed: 7,
};

const COLORS = { base: "#10234D", highlight: "#BDD3FF", background: "#090B10" };
const MAX_RIPPLES = 4;
const STILL_TIME = 7; // light time (s) used for the still frame

const VERTEX = /* glsl */ `
  attribute vec2 aCenter;   // world x, z of the slab (already rotated and nudged)
  attribute vec2 aVar;      // x: rest height offset, y: random 0..1
  attribute vec2 aSpring;   // x: pointer lift, y: pointer lean (per-slab springs, 0..1, updated on the CPU)
  uniform float uTime;     // seconds, drives ripple age
  uniform float uIntro;     // seconds since the intro started (large = finished)
  uniform vec2 uZRange;     // min / max world z of the field, for the front-to-back delay
  uniform float uThickness;
  uniform float uYaw;
  uniform vec3 uPointer;    // x, z, strength 0..1
  uniform vec4 uRipple[${MAX_RIPPLES}]; // x, z, start time, amplitude
  uniform float uLift;
  uniform float uLean;
  uniform float uFogNear;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vH;
  varying float vIntroFade;
  varying vec2 vLocal;

  vec3 rotateAxis(vec3 v, vec3 k, float a) {
    float c = cos(a), s = sin(a);
    return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
  }

  void main() {
    // yaw (the slab is a square rotated with the floor)
    float cy = cos(uYaw), sy = sin(uYaw);
    mat3 yaw = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
    vec3 p = yaw * position;
    vec3 n = yaw * normal;
    vH = clamp(position.y / uThickness, 0.0, 1.0);
    vLocal = position.xz;

    // pointer: nearby slabs rise and lean towards it. The easing is a spring per slab (aSpring), so they ease up and settle back
    vec2 toP = uPointer.xy - aCenter;
    float d = length(toP);
    float rise = uLift * 0.2 * aSpring.x;
    float lean = uLean * 0.2 * aSpring.y;

    // click ripples: a ring that travels outwards and decays
    float wave = 0.0;
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 r = uRipple[i];
      float age = uTime - r.z;
      if (r.w > 0.0 && age > 0.0 && age < 4.0) {
        float w = length(aCenter - r.xy) - age * 3.0;
        wave += cos(w * 3.2) * exp(-w * w / 1.6) * r.w * exp(-age * 1.15) * smoothstep(0.0, 0.35, age);
      }
    }
    rise += wave * 0.16;

    // intro: slabs rise out of the dark, nearest row first
    float front = clamp((aCenter.y - uZRange.x) / max(uZRange.y - uZRange.x, 0.001), 0.0, 1.0);
    float t = clamp((uIntro - (1.0 - front) * 0.9 - aVar.y * 0.12) / 1.1, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - t, 3.0);
    vIntroFade = (1.0 - e) * 0.92;

    // lean about the slab's middle
    vec3 pivot = vec3(0.0, uThickness * 0.5, 0.0);
    if (d > 0.001 && abs(lean) > 0.0001) {
      vec2 dir = toP / d;
      vec3 axis = vec3(dir.y, 0.0, -dir.x);
      p = pivot + rotateAxis(p - pivot, axis, lean);
      n = rotateAxis(n, axis, lean);
    }

    vec3 world = p + vec3(aCenter.x, aVar.x + rise - (1.0 - e) * 1.3, aCenter.y);
    vWorld = world;
    vNormal = n;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uHi;
  uniform vec3 uBg;
  uniform vec4 uLights[4];  // x, z, intensity, sigma
  uniform float uLightCount;
  uniform float uLightIntensity;
  uniform float uEdgeGlow;
  uniform float uRim;
  uniform float uFrost;
  uniform float uGrain;
  uniform float uFog;
  uniform float uFogNear;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vH;
  varying float vIntroFade;
  varying vec2 vLocal;
  uniform float uHalf;      // half the slab's outline width

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(cameraPosition - vWorld);
    float top = smoothstep(0.6, 0.95, n.y);
    float side = 1.0 - top;
    float bevel = smoothstep(0.08, 0.45, n.y) * (1.0 - smoothstep(0.6, 0.97, n.y));

    // light travelling under the glass: broad gaussian pools on the floor plane
    float illum = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uLightCount) break;
      vec4 L = uLights[i];
      vec2 dl = vWorld.xz - L.xy;
      illum += L.z * exp(-dot(dl, dl) / (2.0 * L.w * L.w));
    }
    illum = clamp(illum * uLightIntensity, 0.0, 1.5);

    // soft, slow streaks of light inside the glass, and a very gentle frosted mottling (fixed in the world, so nothing shimmers)
    float swirl = vnoise(vWorld.xz * 1.7 + 3.1) * 0.65 + vnoise(vWorld.xz * 3.6) * 0.35;
    float fr = vnoise(vWorld.xz * 14.0) * 0.6 + vnoise(vWorld.xz * 40.0) * 0.4;
    float frost = 1.0 + (fr - 0.5) * uFrost * 0.22;

    vec3 keyDir = normalize(vec3(-0.35, 0.9, 0.3));
    float key = max(dot(n, keyDir), 0.0);
    vec3 col = uBase * (0.34 + 0.4 * key);

    // deep navy -> mid blue -> pale blue-white as the light gets stronger
    float lit = illum * (0.78 + 0.44 * swirl) * frost;
    vec3 mid = vec3(0.12, 0.3, 0.86);
    vec3 ramp = mix(uBase * 1.5, mid, smoothstep(0.05, 0.5, lit));
    ramp = mix(ramp, uHi, smoothstep(0.85, 1.7, lit));
    col += ramp * lit * (top * 0.62 + side * 0.5);

    // broad, soft sheen on the lit top faces, like light sliding across polished glass
    vec3 hv = normalize(keyDir + v);
    col += uHi * pow(max(dot(n, hv), 0.0), 30.0) * top * illum * 0.16;

    // glass rim: the slab's edge glows from inside, brightest near the light
    float edgeD = uHalf - max(abs(vLocal.x), abs(vLocal.y));
    float rimIn = (1.0 - smoothstep(0.0, 0.11, edgeD)) * top;
    col += uHi * rimIn * uEdgeGlow * (0.05 + illum * 0.8);
    col += uHi * bevel * uEdgeGlow * (0.1 + illum * 1.3);
    // the light under the slab shows through its sides, brightest near the bottom
    col += uHi * side * illum * (1.0 - vH) * 0.5 * frost;
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    col += uHi * fres * uRim * (0.03 + illum * 0.3);

    col += (hash(gl_FragCoord.xy) - 0.5) * uGrain * 0.03;

    // distance fog into the background, and the intro fade
    float dist = length(cameraPosition - vWorld);
    float fog = 1.0 - exp(-max(dist - uFogNear, 0.0) * uFog * 0.45);
    col = mix(col, uBg, clamp(max(fog, vIntroFade), 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

type Three = typeof import("three");

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function GlassTileBackground({
  config,
  className = "",
}: {
  config?: Partial<GlassTileConfig>;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  // The settings are read once, on mount. Changing them at runtime is not supported.
  const configRef = useRef(config);

  useEffect(() => {
    const host = hostRef.current;
    const area = host?.parentElement;
    if (!host || !area) return;
    const cfg: GlassTileConfig = { ...defaultGlassTileConfig, ...configRef.current };

    let cancelled = false;
    let teardown: (() => void) | undefined;

    (async () => {
      const THREE: Three = await import("three");
      if (cancelled) return;

      let renderer: InstanceType<Three["WebGLRenderer"]>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: the static dark banner stays
      }
      renderer.setClearColor(COLORS.background, 1);
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-hidden", "true");
      canvas.tabIndex = -1;
      canvas.style.cssText = "display:block;width:100%;height:100%;visibility:hidden;touch-action:auto;";
      host.appendChild(canvas);

      // ---- geometry: one bevelled rounded slab, reused for every tile ----
      const size = 1 - cfg.gap;
      const bevel = Math.min(cfg.bevel, cfg.thickness / 2 - 0.001);
      const inner = size - bevel * 2; // outline before the bevel adds its width back
      const hw = inner / 2;
      const r = Math.max(0.005, Math.min(cfg.radius - bevel, hw));
      const shape = new THREE.Shape();
      shape.moveTo(-hw + r, -hw);
      shape.lineTo(hw - r, -hw);
      shape.absarc(hw - r, -hw + r, r, -Math.PI / 2, 0, false);
      shape.lineTo(hw, hw - r);
      shape.absarc(hw - r, hw - r, r, 0, Math.PI / 2, false);
      shape.lineTo(-hw + r, hw);
      shape.absarc(-hw + r, hw - r, r, Math.PI / 2, Math.PI, false);
      shape.lineTo(-hw, -hw + r);
      shape.absarc(-hw + r, -hw + r, r, Math.PI, Math.PI * 1.5, false);
      const slab = new THREE.ExtrudeGeometry(shape, {
        depth: cfg.thickness - bevel * 2,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelOffset: 0,
        bevelSegments: 2,
        curveSegments: 4,
        steps: 1,
      });
      slab.rotateX(-Math.PI / 2); // extrusion axis becomes "up"
      slab.translate(0, bevel, 0); // underside at y = 0, top at y = thickness
      slab.computeBoundingSphere();

      // ---- instances: seeded layout, built once ----
      const rand = mulberry32(cfg.seed);
      const yaw = (cfg.angle * Math.PI) / 180;
      const cs = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const centers: number[] = [];
      const vars: number[] = [];
      let zMin = Infinity;
      let zMax = -Infinity;
      for (let i = -cfg.grid; i <= cfg.grid; i++) {
        for (let j = -cfg.grid; j <= cfg.grid; j++) {
          const keep = rand() < cfg.density;
          const jx = (rand() - 0.5) * cfg.scatter * cfg.gap;
          const jz = (rand() - 0.5) * cfg.scatter * cfg.gap;
          const hv = (rand() - 0.5) * cfg.heightVariance;
          const rnd = rand();
          if (!keep) continue;
          const lx = i + jx;
          const lz = j + jz;
          // rotate the layout so the rows run diagonally (yaw about the vertical axis)
          const x = lx * cs + lz * sn;
          const z = -lx * sn + lz * cs;
          // the camera never moves, so slabs far outside the widest banner it can frame are never seen: leave them out
          if (x < -26 || x > 24 || z < -9 || z > 8) continue;
          centers.push(x, z);
          vars.push(hv, rnd);
          zMin = Math.min(zMin, z);
          zMax = Math.max(zMax, z);
        }
      }
      const count = centers.length / 2;
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.index = slab.index;
      geometry.setAttribute("position", slab.getAttribute("position"));
      geometry.setAttribute("normal", slab.getAttribute("normal"));
      geometry.setAttribute("aCenter", new THREE.InstancedBufferAttribute(new Float32Array(centers), 2));
      geometry.setAttribute("aVar", new THREE.InstancedBufferAttribute(new Float32Array(vars), 2));
      // Per-slab pointer springs (lift, lean). The few hundred slabs are cheap to step on the CPU; the GPU only reads the result.
      const springData = new Float32Array(count * 2);
      const springVel = new Float32Array(count * 2);
      const springAttr = new THREE.InstancedBufferAttribute(springData, 2);
      springAttr.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute("aSpring", springAttr);
      geometry.instanceCount = count;

      const lightCount = Math.max(1, Math.min(4, Math.round(cfg.lights)));
      const uniforms = {
        uTime: { value: 0 },
        uIntro: { value: cfg.intro ? 0 : 99 },
        uZRange: { value: new THREE.Vector2(zMin, zMax) },
        uThickness: { value: cfg.thickness },
        uHalf: { value: size / 2 },
        uYaw: { value: yaw },
        uPointer: { value: new THREE.Vector3(0, 0, 0) },
        uRipple: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 0, 0)) },
        uLift: { value: cfg.lift },
        uLean: { value: cfg.lean },
        uFogNear: { value: 0 },
        uBase: { value: new THREE.Color(COLORS.base) },
        uHi: { value: new THREE.Color(COLORS.highlight) },
        uBg: { value: new THREE.Color(COLORS.background) },
        uLights: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 1)) },
        uLightCount: { value: lightCount },
        uLightIntensity: { value: cfg.lightIntensity },
        uEdgeGlow: { value: cfg.edgeGlow },
        uRim: { value: cfg.rim },
        uFrost: { value: cfg.frost },
        uGrain: { value: cfg.grain },
        uFog: { value: cfg.fog },
      };
      const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms });
      // The slabs are drawn with the instance attributes above; `Mesh` + instanced geometry keeps it to one draw call.
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      const scene = new THREE.Scene();
      scene.add(mesh);
      const camera = new THREE.PerspectiveCamera(cfg.perspective, 1, 0.1, 80);

      // ---- camera: stationary, framed for the banner's shape ----
      const target = new THREE.Vector3();
      let wide = 1; // 0 (square) .. 1 (wide banner)
      let sc = 1; // how much more floor a taller banner shows, so slabs keep a similar size on screen
      const frame = (w: number, h: number) => {
        const aspect = w / h;
        wide = Math.min(1, Math.max(0, (aspect - 1) / 3));
        camera.aspect = aspect;
        sc = Math.min(1.9, Math.max(1, h / 216));
        const viewH = (2.5 * sc) / cfg.zoom;
        const dist = viewH / 2 / Math.tan((cfg.perspective * Math.PI) / 360);
        const el = (cfg.tilt * Math.PI) / 180;
        // slide the framing so the glass sits to the right of the text on a wide banner
        target.set(-1.5 * sc * wide * (Math.min(aspect, 5) / 5 + 0.4), 0, 0);
        camera.position.set(target.x, Math.sin(el) * dist, Math.cos(el) * dist);
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        uniforms.uFogNear.value = dist - 1.0 * sc;
      };
      const resize = () => {
        const w = Math.max(1, area.clientWidth);
        const h = Math.max(1, area.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(w, h, false);
        frame(w, h);
      };

      // ---- lights: smooth continuous paths, computed from elapsed time ----
      const L = uniforms.uLights.value;
      const phases = [0, 2.1, 4.0, 5.3];
      const wx = [0.21, 0.16, 0.13, 0.19];
      const wz = [0.17, 0.23, 0.15, 0.12];
      const weight = [1, 0.8, 0.7, 0.6];
      const setLights = (t: number) => {
        const cx = (0.3 + 1.7 * wide) * sc;
        for (let i = 0; i < lightCount; i++) {
          L[i].set(
            cx + (0.8 + 2.0 * wide) * sc * Math.sin(t * wx[i] + phases[i]),
            (0.1 + 1.0 * Math.sin(t * wz[i] + phases[i] * 1.7)) * sc,
            weight[i],
            (0.9 + 0.22 * i) * sc * cfg.lightSize,
          );
        }
      };

      // ---- state ----
      const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
      let still = reducedQuery.matches;
      let visible = false;
      let started = false; // the intro has begun (first time visible)
      let lost = false;
      let raf = 0;
      let last = 0;
      let tReal = 0;
      let tLight = 0;
      let introT = 0;
      const pointer = { x: 0, z: 0, tx: 0, tz: 0, s: 0, ts: 0 };
      let nextRipple = 0;
      const ray = new THREE.Raycaster();
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -cfg.thickness / 2);
      const hit = new THREE.Vector3();
      const ndc = new THREE.Vector2();

      const toPlane = (clientX: number, clientY: number) => {
        const rect = area.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
        ray.setFromCamera(ndc, camera);
        return ray.ray.intersectPlane(plane, hit) !== null;
      };

      const draw = () => {
        uniforms.uTime.value = tReal;
        uniforms.uIntro.value = cfg.intro && !still ? introT : 99;
        uniforms.uPointer.value.set(pointer.x, pointer.z, pointer.s);
        setLights(still ? STILL_TIME : tLight);
        renderer.render(scene, camera);
        canvas.style.visibility = "visible";
      };

      const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));

      // Soft pop: each slab follows its target through a slightly under-damped spring, so it eases up, overshoots a hair and
      // settles back slowly once the pointer has moved on (no hard on/off). Lean is a little slower than lift.
      const LIFT_K = 46;
      const LIFT_C = 2 * 0.78 * Math.sqrt(LIFT_K);
      const LEAN_K = 30;
      const LEAN_C = 2 * 0.85 * Math.sqrt(LEAN_K);
      const stepSprings = (dt: number) => {
        let moving = false;
        const REACH = 2 * 1.25 * 1.25 * sc; // a taller banner shows more floor, so the pointer reaches a little further
        for (let i = 0; i < count; i++) {
          const dx = centers[i * 2] - pointer.x;
          const dz = centers[i * 2 + 1] - pointer.z;
          const g = pointer.s > 0.001 ? Math.exp(-(dx * dx + dz * dz) / REACH) * pointer.s : 0;
          const a = i * 2;
          const b = a + 1;
          springVel[a] += (LIFT_K * (g - springData[a]) - LIFT_C * springVel[a]) * dt;
          springData[a] += springVel[a] * dt;
          springVel[b] += (LEAN_K * (g - springData[b]) - LEAN_C * springVel[b]) * dt;
          springData[b] += springVel[b] * dt;
          if (Math.abs(springData[a]) + Math.abs(springVel[a]) + Math.abs(springData[b]) + Math.abs(springVel[b]) > 0.0005) moving = true;
          else {
            springData[a] = springData[b] = springVel[a] = springVel[b] = 0;
          }
        }
        if (moving || pointer.ts > 0) springAttr.needsUpdate = true;
      };

      const tick = (now: number) => {
        raf = 0;
        if (!canRun()) return;
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        tReal += dt;
        tLight += dt * cfg.speed;
        if (cfg.intro) introT += dt;
        pointer.x = damp(pointer.x, pointer.tx, 9, dt);
        pointer.z = damp(pointer.z, pointer.tz, 9, dt);
        pointer.s = pointer.ts;
        stepSprings(dt);
        draw();
        raf = requestAnimationFrame(tick);
      };

      const canRun = () => !lost && !still && visible && !document.hidden;
      const start = () => {
        if (raf || !canRun()) return;
        last = performance.now(); // no jump after a pause
        raf = requestAnimationFrame(tick);
      };
      const stop = () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      };
      const drawStill = () => {
        stop();
        pointer.s = 0;
        pointer.ts = 0;
        draw();
      };

      // ---- events (on the banner, never blocking its content) ----
      const interactive = () => cfg.interactive && !still && hoverQuery.matches;
      const onMove = (e: PointerEvent) => {
        if (!interactive() || e.pointerType === "touch") return;
        if (toPlane(e.clientX, e.clientY)) {
          pointer.tx = hit.x;
          pointer.tz = hit.z;
          if (pointer.ts === 0) {
            pointer.x = hit.x; // first contact: start under the cursor instead of sweeping in
            pointer.z = hit.z;
          }
          pointer.ts = 1;
        }
      };
      const onLeave = () => {
        pointer.ts = 0;
      };
      const onDown = (e: PointerEvent) => {
        if (!cfg.ripple || still || !visible) return;
        if (e.button !== 0 && e.pointerType === "mouse") return;
        if ((e.target as Element | null)?.closest("a, button, input, select, textarea, summary, label, [role='button']")) return;
        if (!toPlane(e.clientX, e.clientY)) return;
        uniforms.uRipple.value[nextRipple].set(hit.x, hit.z, tReal, 1);
        nextRipple = (nextRipple + 1) % MAX_RIPPLES;
      };
      area.addEventListener("pointermove", onMove, { passive: true });
      area.addEventListener("pointerleave", onLeave, { passive: true });
      area.addEventListener("pointerdown", onDown, { passive: true });

      const io = new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
          if (visible) {
            started = true;
            if (still) drawStill();
            else start();
          } else {
            stop();
          }
        },
        { threshold: 0.05 },
      );
      io.observe(area);
      const ro = new ResizeObserver(() => {
        resize();
        if (started && (still || !raf)) draw(); // keep a paused or still frame correct after a resize
      });
      ro.observe(area);
      const onVisibility = () => {
        if (document.hidden) stop();
        else start();
      };
      document.addEventListener("visibilitychange", onVisibility);
      const onReduced = () => {
        still = reducedQuery.matches;
        if (!started) return;
        if (still) drawStill();
        else {
          introT = 99; // do not replay the entrance after the preference changes
          start();
        }
      };
      reducedQuery.addEventListener("change", onReduced);
      const onLost = (e: Event) => {
        e.preventDefault();
        lost = true;
        stop();
        canvas.style.visibility = "hidden"; // the static dark banner shows instead
      };
      canvas.addEventListener("webglcontextlost", onLost);

      resize();

      teardown = () => {
        stop();
        io.disconnect();
        ro.disconnect();
        area.removeEventListener("pointermove", onMove);
        area.removeEventListener("pointerleave", onLeave);
        area.removeEventListener("pointerdown", onDown);
        document.removeEventListener("visibilitychange", onVisibility);
        reducedQuery.removeEventListener("change", onReduced);
        canvas.removeEventListener("webglcontextlost", onLost);
        scene.remove(mesh);
        geometry.dispose();
        slab.dispose();
        material.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      };
    })();

    return () => {
      cancelled = true;
      teardown?.();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#090B10] ${className}`}
    />
  );
}
