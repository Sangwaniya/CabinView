import * as THREE from "three";

/**
 * On-load intro flight. Plays automatically, once, with no scroll involved.
 *
 *   start  far and high — 12.9 m out and 5.85 m up, tilted ~21 deg down, so the
 *          auto is small in frame, the street reads to its vanishing point, and
 *          the tail lamps are lit
 *   middle one continuous curve: descends onto the street, swings round the rear
 *          quarter, and comes broadside on the open passenger flank
 *   end    curls in through the side opening and settles on the rear bench,
 *          1.16 m back from the ad screen with the cabin and the street through
 *          the open flank still in frame
 *
 * Two things this does differently from a chain of per-segment tweens:
 *
 *  1. it is ONE Catmull-Rom spline, so there is no velocity zero at the
 *     intermediate keys. Stitched segments with a smoothstep each made the
 *     camera stop dead at every waypoint.
 *  2. it is arc-length parameterised, so a single global ease drives the whole
 *     flight. Sampling the spline directly makes the camera speed up and slow
 *     down wherever the control points happen to bunch together.
 *
 * Every number here was measured against the actual GLB triangles by
 * tools/intro.py — clearance, speed profile, and whether the display is fully
 * inside the frame. Keep the two in sync if you touch this.
 *
 * Metres in the GLB's own space: +Z is the front of the vehicle, Y up, wheels at
 * Y ~= 0. Vehicle bbox is X -0.822..0.822, Y -0.019..1.964, Z -1.497..1.471.
 */

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * The descent deliberately stays INSIDE the lamp line (|x| < 3.25). The poles are
 * only 7 cm across but they run the full 4.4 m up, so a descent hugging x=3.1
 * swept within 17 cm of the pole at z=-5.2. Tightest approach to any lamp the
 * camera is actually *pointed at* is now 52.5 cm.
 *
 * The entry corridor is x=0.45, z=-0.60, y=1.42, and it sits at the AFT edge of the
 * side aperture (which spans z -0.63..+0.63) rather than in the middle of it, where
 * clearance is best. That costs about 8 cm of bodywork clearance and is worth it:
 * entering level with the display meant passing 65 cm from it and then backing off
 * to the resting 1.16 m, so the display swelled to 74% of frame width, clipped the
 * left and bottom edges, and shrank again — a visible lurch in the last half second.
 * Crossing further aft makes the distance to the display rise monotonically from the
 * moment the camera is inside.
 *
 * Measured tightest clearance over the whole flight: 8.3 cm, at 99.5% — i.e. the
 * parked position itself, wedged between the bench and the seat back, not the
 * doorway. `Scene.tsx` sets `near` to 0.02 for exactly this reason.
 */
const POS = [
  v(2.60, 5.85, -11.20), // far top: 12.9 m out, ~21 deg down, street to the horizon
  v(2.62, 5.05, -10.05), // eases off the hold, still high
  v(2.64, 3.95, -8.45), // descending - most of the height is lost here
  v(2.68, 2.85, -6.55), // still well inboard of the lamp line
  v(2.72, 2.20, -4.60), // passing the lamp at (3.25, -5.2)
  v(2.78, 1.90, -3.10), // rear quarter, roof still in frame
  v(2.90, 1.74, -1.20), // broadside of the open flank
  v(2.35, 1.54, -0.05), // curls inward AND forward - the top of the arc
  v(1.30, 1.45, -0.52), // lined up on the aperture
  v(0.45, 1.42, -0.60), // crossing the opening plane (~24 cm clear)
  // Then aft, onto the rear bench — and deliberately *over* its backrest rather than
  // in front of it. The backrest is a low slab (z -1.208..-1.015, top y 1.347) built
  // from a handful of very wide triangles, so a vertex-only probe misses it entirely
  // while a ray-cast finds it blocking all five screen corners: any eye below y 1.347
  // and aft of z -1.015 is looking at the back of the seat, not the display. That is
  // the wall the previous 85 cm resting shot was up against.
  //
  // Clearing the backrest costs 8 cm of height and buys 30 cm of distance. It is also
  // where a real head is — the backrest of an auto's rear bench comes up to your
  // shoulder blades, not your ears.
  //
  // x is 0, the lateral centreline of both the bench (which spans x ±0.689) and the
  // vehicle (bbox x ±0.822), so the cabin frames symmetrically: equal door pillar,
  // equal open flank, equal street on either side of the display.
  //
  // The display itself sits at x -0.0301, 3 cm to the left of that centreline, because
  // it is mounted on the driver's seat back and *that* is not centred in the vehicle
  // (it spans x -0.271..0.211, midpoint -0.030). Do not "fix" this by sliding the panel
  // to x=0 — the bezel already clears the seat edges by only 4 mm a side, so it would
  // overhang the mount by 2.6 cm. The 3 cm is absorbed here instead: the eye sits on
  // the vehicle's centreline and the aim goes to the panel's true centre, which is a
  // 1.5 deg yaw. That puts the display exactly mid-frame and the cabin within 2.4% of
  // symmetric — the smallest total error available, given the two centres differ.
  v(0.16, 1.43, -0.92), // inside, swinging aft
  v(0.0, 1.43, -1.22), // seated dead centre of the bench: 1.16 m from the display
  v(0.0, 1.43, -1.22), // repeated so the spline parks instead of overshooting
];

/**
 * The aim tracks the *vehicle* through the whole exterior arc and only converges
 * on the display once the camera is through the aperture. Aiming at the screen
 * from outside pointed the lens at the rear body panel, which shoved the auto
 * off to one side of frame with dead space beside it.
 *
 * Through the descent the target sits slightly AHEAD of the vehicle (+Z) rather
 * than on it. That is what keeps the road and its vanishing point in frame while
 * the camera is high: aim straight down at the roof and the shot becomes a
 * top-down of tarmac with no depth cue at all.
 */
const LOOK = [
  v(0.0, 1.15, 0.95), // ahead of the auto - street reads to the horizon
  v(0.0, 1.16, 0.9),
  v(0.0, 1.18, 0.78),
  v(0.0, 1.2, 0.62),
  v(0.0, 1.23, 0.45),
  v(0.0, 1.26, 0.25), // rear quarter: auto centred
  v(0.0, 1.2, -0.25), // broadside: centred on the open flank
  v(-0.05, 1.16, -0.42), // curl: into the cabin, aft of the screen
  v(-0.03, 1.18, -0.15),
  v(-0.0301, 1.1833, -0.0858),
  // Aim locks onto the display centre here and never moves again. Repeated
  // trailing points keep the Catmull-Rom flat, so the last quarter of the flight
  // is pure translation. Letting the aim keep swinging while the display already
  // filled 60% of the frame pushed it off the left edge.
  //
  // This is the display's measured centre, exactly — not a nudge off it. lookAt
  // projects the aim point to the dead centre of the frame, so the panel lands
  // centred both ways: horizontally on the frame's midline, vertically on it too
  // (y is the panel's real centre after it was raised on the seat back).
  //
  // An earlier revision biased x left of centre to open the passenger flank up on
  // the right. That put the panel's midpoint at 434 px of 960 — visibly off — and
  // read as a framing mistake rather than as composition, because the cabin
  // around it is symmetric and the eye has the door pillars to measure against.
  v(-0.0301, 1.1833, -0.0858),
  v(-0.0301, 1.1833, -0.0858),
  v(-0.0301, 1.1833, -0.0858),
];

/**
 * Opens at 50 deg because the horizon has to stay inside the establishing frame at a
 * ~21 deg downward pitch, and that needs fov comfortably over 2x the pitch. It then
 * tightens through the descent, and *re-opens* over the last three keys.
 *
 * That last part is the deliberate bit, and it is not a mistake. The table used to fall
 * monotonically to 31 deg, which framed the display and essentially nothing else — the
 * shot could have been a photograph of a monitor on a stand. The whole proposition is
 * that the ad plays inside a moving auto, so the resting frame has to show the cabin
 * around the screen and the street through the open flank. Widening back out to 40 deg
 * is what puts them there.
 *
 * The lens still never widens *during* the descent, where a fov change reads as a zoom;
 * the re-opening happens over the final approach, where the camera is already close to
 * parked and it reads as settling into a seat.
 */
const FOV = [50, 49, 47, 44, 41, 39, 36, 35, 36, 38, 40, 40, 40];

/**
 * World-space width the *final* shot must contain — see introFov. The panel is 0.445 m
 * wide; 0.62 leaves cabin either side of it rather than cropping to the bezel.
 */
const FINAL_WIDTH = 0.62;

const posCurve = new THREE.CatmullRomCurve3(POS, false, "catmullrom", 0.5);
const lookCurve = new THREE.CatmullRomCurve3(LOOK, false, "catmullrom", 0.5);

// Arc-length table resolution. The default 200 is fine visually, but the Python
// that verified the clearance and speed figures used 600, and a coarser table
// shifts the sampled t by enough to move the tightest-clearance reading by a
// centimetre or two. Matching it keeps the two implementations comparable.
posCurve.arcLengthDivisions = 600;

/** Total flight length in metres, for reference: ~15.25 m. */
export const PATH_LENGTH = posCurve.getLength();

/** Hold the establishing shot for the first slice of the tween. */
const DWELL = 0.07;

/**
 * Note the clamp on the *result*, not just the input.
 *
 * This looks redundant and is not. The polynomial is exactly 1 at x=1 in real
 * arithmetic, but for x a few ULPs below 1 — say 0.9999999999999974, which is what
 * accumulating a per-frame delta actually produces — it evaluates to
 * 1.0000000000000009. Feeding that to getUtoTmapping walks the arc-length table one
 * index past its end, reads `undefined`, and returns NaN; getPoint(NaN) then indexes
 * the control points with NaN and throws. Thrown from inside useFrame that kills
 * R3F's render loop outright, so the canvas freezes on its last drawn frame — the
 * failure looks exactly like a static photo of the vehicle, with nothing in the
 * console to connect it to a rounding error 15 decimal places down.
 *
 * It is also frame-rate dependent: at 60 fps the accumulation happened to land on
 * exactly 1.0 and never tripped it, at 20 fps it did.
 */
const smootherstep = (t: number) => {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return THREE.MathUtils.clamp(x * x * x * (x * (6 * x - 15) + 10), 0, 1);
};

/** Piecewise-linear read of a per-key scalar at spline parameter t. */
function lerpKeys(values: number[], t: number) {
  const p = (values.length - 1) * THREE.MathUtils.clamp(t, 0, 1);
  const i = Math.min(Math.floor(p), values.length - 2);
  return THREE.MathUtils.lerp(values[i], values[i + 1], p - i);
}

export type Shot = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; t: number };

export const makeShot = (): Shot => ({
  pos: POS[0].clone(),
  look: LOOK[0].clone(),
  fov: FOV[0],
  t: 0,
});

/**
 * Sample the flight. `raw` is the tween's own 0..1 time; `out` is mutated and
 * returned so this can run every frame without allocating.
 */
export function sampleIntro(raw: number, out: Shot): Shot {
  const u = smootherstep((THREE.MathUtils.clamp(raw, 0, 1) - DWELL) / (1 - DWELL));
  // getUtoTmapping converts arc length back to the spline's own parameter, which
  // is what makes the ease control *distance travelled* rather than knot index.
  // The second argument is an absolute distance override; 0 is falsy, so three
  // takes the u branch. (Its .d.ts declares the parameter required even though
  // the implementation defaults it to null.)
  //
  // Clamped on the way out as well as on the way in. getPoint indexes the control
  // point array from t with no bounds check, so anything outside [0,1] — or a NaN
  // arriving from a caller — throws from inside the render loop and takes the whole
  // canvas with it. One arithmetic op is cheap insurance against a blank page.
  const t = THREE.MathUtils.clamp(posCurve.getUtoTmapping(u, 0) || 0, 0, 1);
  posCurve.getPoint(t, out.pos);
  lookCurve.getPoint(t, out.look);
  out.fov = lerpKeys(FOV, t);
  out.t = t;
  return out;
}

/**
 * How far inside the cabin the camera is: 0 out on the street, 1 seated.
 *
 * Driven by the spline parameter rather than tween time so it stays correct if
 * the duration or the ease change. POS[9] of 13 is the aperture crossing, i.e.
 * t = 9/12 = 0.75, so the fade brackets that moment. Used to dim the exterior lamp
 * bloom, which is a good look from the street and a distraction once you are
 * sitting in the seat.
 */
export function interiorAmount(shot: Shot): number {
  return THREE.MathUtils.smoothstep(shot.t, 0.68, 0.86);
}

/**
 * Authored fov, widened only at the very end so narrow viewports still fit the
 * display.
 *
 * The widening cannot apply along the whole flight: mid-arc the camera passes
 * within ~45 cm of its own aim point, so a constant "must frame 0.62 m" rule
 * demanded ~47 deg there and the lens visibly popped open and shut. So the
 * guarantee is computed against the *final* geometry and faded in over the last
 * fifth of the path, where the camera is already nearly parked.
 */
export function introFov(shot: Shot, aspect: number): number {
  const dist = POS[POS.length - 1].distanceTo(LOOK[LOOK.length - 1]);
  const need = THREE.MathUtils.radToDeg(
    2 * Math.atan(FINAL_WIDTH / 2 / Math.max(aspect * dist, 1e-6))
  );
  const extra = Math.max(0, Math.min(need, 100) - FOV[FOV.length - 1]);
  return shot.fov + extra * smootherstep((shot.t - 0.8) / 0.2);
}

/**
 * Passenger head-turn, layered on once the camera is parked: a slow drift of the
 * aim across the display plane plus a matching breath on the position, so the
 * held final frame has life in it without ever losing the display.
 *
 * `amount` ramps this in — pass 0 during the flight, since the camera is already
 * moving fast and a wobble on top just reads as a shaky operator.
 */
export function applyIdlePan(shot: Shot, amount: number, time: number) {
  if (amount <= 0) return;
  const yaw = Math.sin(time * 0.34) * 0.055 * amount; // metres at the display plane
  const pitch = Math.sin(time * 0.23 + 1.1) * 0.022 * amount;
  shot.look.x += yaw;
  shot.look.y += pitch;
  shot.pos.x -= yaw * 0.35;
  shot.pos.y += Math.sin(time * 0.41) * 0.008 * amount;
}
