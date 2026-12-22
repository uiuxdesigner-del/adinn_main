import * as THREE from "three";

/**
 * Bounds-based framing for the city PerspectiveCamera.
 *
 * Keeps the given view direction (so the isometric look and the azimuth/polar locks stay
 * valid) and finds the closest camera distance plus a sideways/vertical shift (perpendicular
 * to the view, so depth is unchanged) at which all 8 corners of `box` project inside the
 * requested screen region. The region is given in NDC (-1..1) of the full canvas, which lets
 * callers leave room for the header and the info card.
 */
export type ScreenRegion = { left: number; right: number; bottom: number; top: number };

let _corners: THREE.Vector3[] = [];
const _center = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _rel = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);

export function fitBoxToRegion(params: {
  camera: THREE.PerspectiveCamera;
  boxes: THREE.Box3[]; // several tight boxes fit better than one loose AABB
  viewDirection: THREE.Vector3; // from target towards camera
  region: ScreenRegion;
  outPosition: THREE.Vector3;
  outTarget: THREE.Vector3;
  maxDistance?: number; // cap zoom-out (narrow portrait screens); centred when capped
}): boolean {
  const { camera, boxes, viewDirection, region, outPosition, outTarget, maxDistance } = params;
  const all = new THREE.Box3();
  _corners = [];
  for (const box of boxes) {
    if (box.isEmpty()) continue;
    all.union(box);
    const { min, max } = box;
    for (let i = 0; i < 8; i++) {
      _corners.push(
        new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z),
      );
    }
  }
  if (all.isEmpty()) return false;
  all.getCenter(_center);
  _dir.copy(viewDirection).normalize();
  _fwd.copy(_dir).negate();
  _right.crossVectors(_fwd, WORLD_UP).normalize();
  _up.crossVectors(_right, _fwd).normalize();

  const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tx = ty * camera.aspect;

  // for distance D: feasible lateral shift range per axis, intersected over all corners
  const solve = (D: number) => {
    let xLo = -Infinity, xHi = Infinity, yLo = -Infinity, yHi = Infinity;
    for (let i = 0; i < _corners.length; i++) {
      _rel.copy(_corners[i]).sub(_center).addScaledVector(_dir, -D); // corner - camPos
      const depth = _rel.dot(_fwd);
      if (depth <= camera.near) return null;
      const x = _rel.dot(_right);
      const y = _rel.dot(_up);
      xLo = Math.max(xLo, x - region.right * depth * tx);
      xHi = Math.min(xHi, x - region.left * depth * tx);
      yLo = Math.max(yLo, y - region.top * depth * ty);
      yHi = Math.min(yHi, y - region.bottom * depth * ty);
    }
    if (xLo > xHi || yLo > yHi) return null;
    return { sx: (xLo + xHi) / 2, sy: (yLo + yHi) / 2 };
  };

  let lo = 0.5;
  let hi = 400;
  if (!solve(hi)) return false;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (solve(mid)) hi = mid;
    else lo = mid;
  }
  let s = solve(hi)!;
  if (maxDistance !== undefined && hi > maxDistance) {
    // cannot fit fully: keep the cap and centre on the bounds' projected middle
    hi = maxDistance;
    s = solve(hi) ?? { sx: 0, sy: 0 };
  }

  outTarget.copy(_center).addScaledVector(_right, s.sx).addScaledVector(_up, s.sy);
  outPosition.copy(outTarget).addScaledVector(_dir, hi);
  return true;
}

/** Visible canvas region below the fixed header, optionally left of the right-hand info card. */
export function getViewRegion(opts: { withInfoPanel: boolean; margin: number }): ScreenRegion {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const header = document.querySelector("header");
  const headerPx = THREE.MathUtils.clamp(header ? header.getBoundingClientRect().bottom : 72, 0, H * 0.3);

  const leftPx = 0;
  let rightPx = W;
  // matches buildingInfoPanel.ts: right 32px, width min(360px, 100vw - 32px); on narrow
  // viewports the card overlays the scene, so use the full width there
  if (opts.withInfoPanel && W >= 768) rightPx = W - (Math.min(360, W - 32) + 32 + 24);

  const topPx = headerPx;
  const bottomPx = H;
  const mx = (rightPx - leftPx) * opts.margin;
  const my = (bottomPx - topPx) * opts.margin;

  const toX = (px: number) => (px / W) * 2 - 1;
  const toY = (px: number) => 1 - (px / H) * 2;
  return {
    left: toX(leftPx + mx),
    right: toX(rightPx - mx),
    top: toY(topPx + my),
    bottom: toY(bottomPx - my),
  };
}
