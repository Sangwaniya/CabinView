import * as THREE from "three";

/**
 * NOT CURRENTLY WIRED UP. The camera is driven by introPath.ts — an autoplay
 * flight that runs on load with no scroll involved.
 *
 * This file is kept because its numbers are measured rather than guessed, and the
 * scroll phase still has to be built. The one thing worth reusing is the shape of
 * the 0% and 33% exterior keys.
 *
 * Do NOT reuse the SCREEN_* constants or the 66% key below. They describe the
 * display as it was originally authored — 33.2 × 18.7 cm centred at y 1.130 — and
 * a camera parked 66 cm from it. The display has since been enlarged to 44.5 ×
 * 25.0 cm and raised to y 1.183, and the intro now rests 1.16 m back so the cabin
 * and the street stay in frame. introPath.ts holds the current numbers.
 *
 * -------------------------------------------------------------------------
 *
 * Scroll-driven camera flight path.
 *
 * Progress runs 0 -> 1 over the whole page and lands exactly on a keyframe at
 * 0%, 33%, 66% and 100%:
 *
 *   0%   sleek angled exterior top-view — establishes the vehicle
 *   33%  swooped down to the passenger side, looking in through the open flank
 *   66%  entirely inside the cabin, locked on the ad screen behind the driver
 *   100% still inside, gentle head-turn pan while the CTA is read
 *
 * Between keys the position follows a quadratic Bézier so the swoop arcs around
 * the bodywork instead of cutting through it — the handles were picked by
 * measuring point-to-triangle clearance against the GLB (tightest point on the
 * whole path is ~15.0 cm, at the moment the camera threads the side opening).
 *
 * The reason this is no longer the site's camera: each segment gets its own
 * smoothstep, so velocity hits zero at 33% and 66%. Sampled continuously the
 * camera visibly stops dead twice. introPath.ts uses one arc-length
 * parameterised spline precisely to avoid that.
 *
 * All coordinates are metres in the GLB's own space: +Z is the front of the
 * vehicle, Y is up, the wheels sit at Y≈0.
 */

export const SCREEN_CENTER = new THREE.Vector3(-0.03, 1.13, -0.0735);
/** Display normal: +15° up-tilt toward the passenger's eyeline. */
export const SCREEN_NORMAL = new THREE.Vector3(0, 0.2588, -0.9659);
export const SCREEN_SIZE = { w: 0.332, h: 0.1868 };

export type CameraKey = {
  /** Camera position. */
  pos: THREE.Vector3;
  /** Point the camera looks at. */
  look: THREE.Vector3;
  /** Vertical field of view on a wide viewport. */
  fov: number;
  /** World-space width the shot must always contain (drives the lens on narrow viewports). */
  width: number;
};

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const KEYS: CameraKey[] = [
  // 0% — hero: three-quarter view from above, vehicle low in frame under the headline
  { pos: v(2.95, 2.55, 3.6), look: v(0.0, 1.55, 0.15), fov: 38, width: 4.6 },
  // 33% — captive audience: broadside off the passenger flank with a slight aft
  // bias, so the sightline runs straight through the open side onto the rear
  // bench. The opening was measured at Z −0.58..+0.55: park the camera aft of
  // that and it looks *past* the solid rear flank, filling the frame with
  // bodywork instead of interior.
  { pos: v(3.75, 1.62, -1.15), look: v(0.0, 1.02, -0.32), fov: 33, width: 3.2 },
  // 66% — hardware: inside the cabin, screen locked left of centre so the copy has room
  { pos: v(-0.03, 1.301, -0.711), look: v(-0.141, 1.13, -0.0735), fov: 31, width: 0.66 },
  // 100% — ROI: same seat, a few centimetres of drift plus the runtime pan
  { pos: v(-0.105, 1.308, -0.73), look: v(-0.141, 1.13, -0.0735), fov: 31.5, width: 0.68 },
];

/** Bézier handles for the position of each segment. */
const CTRL = [
  v(3.6, 2.0, 1.5), // swoop around the front-right shoulder
  v(1.45, 1.42, -0.18), // thread the side opening (Z −0.58..+0.55)
  v(-0.068, 1.305, -0.721), // barely moves
];

/** Bézier handles for the look-at target of each segment. */
const LOOK_CTRL = [v(0.9, 1.15, 0.3), v(-0.05, 1.08, -0.2), v(-0.141, 1.13, -0.0735)];

const smoothstep = (t: number) => t * t * (3 - 2 * t);

function bezier(out: THREE.Vector3, a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, t: number) {
  const u = 1 - t;
  return out
    .copy(a)
    .multiplyScalar(u * u)
    .addScaledVector(c, 2 * u * t)
    .addScaledVector(b, t * t);
}

export type Shot = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; width: number };

/**
 * Sample the path. `progress` is clamped to [0,1]; `out` is mutated and returned
 * so this can run every frame without allocating.
 */
export function sampleShot(progress: number, out: Shot): Shot {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  const seg = Math.min(Math.floor(p * 3), 2);
  const t = smoothstep(p * 3 - seg);
  const k0 = KEYS[seg];
  const k1 = KEYS[seg + 1];

  bezier(out.pos, k0.pos, CTRL[seg], k1.pos, t);
  bezier(out.look, k0.look, LOOK_CTRL[seg], k1.look, t);
  out.fov = THREE.MathUtils.lerp(k0.fov, k1.fov, t);
  out.width = THREE.MathUtils.lerp(k0.width, k1.width, t);
  return out;
}

export const makeShot = (): Shot => ({
  pos: new THREE.Vector3(),
  look: new THREE.Vector3(),
  fov: KEYS[0].fov,
  width: KEYS[0].width,
});

/**
 * Widen the lens on narrow viewports so `shot.width` always fits horizontally.
 * On 16:9 and wider this returns the authored fov untouched; on a portrait phone
 * it opens up (e.g. 31° -> ~94° at 9:19.5) which keeps the screen fully visible
 * without shoving the camera outside the cabin.
 */
export function shotFov(shot: Shot, aspect: number): number {
  const dist = shot.pos.distanceTo(shot.look);
  const need = 2 * THREE.MathUtils.radToDeg(Math.atan(shot.width / 2 / Math.max(aspect * dist, 1e-6)));
  return Math.max(shot.fov, Math.min(need, 100));
}

/**
 * Passenger head-turn: a slow figure-of-eight added to the look-at target, and a
 * matching breath on the position. Ramps in over the last third so the locked-on
 * 66% frame stays still and only the CTA section drifts.
 */
export function applyIdlePan(shot: Shot, progress: number, time: number) {
  const amount = THREE.MathUtils.smoothstep(progress, 0.62, 1.0);
  if (amount <= 0) return;
  const yaw = Math.sin(time * 0.34) * 0.055 * amount; // metres at the screen plane
  const pitch = Math.sin(time * 0.23 + 1.1) * 0.022 * amount;
  shot.look.x += yaw;
  shot.look.y += pitch;
  shot.pos.x -= yaw * 0.35;
  shot.pos.y += Math.sin(time * 0.41) * 0.008 * amount;
}
