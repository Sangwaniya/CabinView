/**
 * Shared clock for the on-load intro flight.
 *
 * Module scope and plainly mutable, same as `scroll` in scrollProgress.ts, and for
 * the same reason: `raw` is written ~60×/s, the camera rig reads it and writes
 * `interior`, and the vehicle reads that — all inside the render loop. Routing any
 * of it through React state would re-render the tree on every frame of the flight,
 * which is precisely when the frame budget is tightest; passing a ref down as a prop
 * and mutating it would trip the React Compiler's immutability rule. A module
 * singleton is the honest shape for "one clock several loops share".
 *
 *  raw      0 → 1 playback time. Not distance and not eased — the ease and the
 *           arc-length reparameterisation both live in sampleIntro.
 *  interior 0 out on the street → 1 seated in the cabin. Derived from where the
 *           camera actually is on the spline, not from `raw`, so it stays correct
 *           if the duration or the ease change.
 *  playing  whether the clock should advance. The camera rig is what advances it,
 *           from its own useFrame delta — see the note below.
 *  duration seconds the flight should take. Lives here rather than as a constant in
 *           the rig because it is chosen at start time (reduced motion gets a
 *           shorter flight).
 *  started  whether the flight has ever been started, so a second mount can tell
 *           "already ran, park the camera" from "hasn't started yet".
 *  finished whether the camera has landed in the seat. Read by the UI to hold the
 *           hero copy back until the flight is over.
 *
 * The clock is advanced from R3F's render loop and NOT from a GSAP tween, which is
 * a deliberate change after the intro shipped as a static frame. A tween runs on
 * gsap.ticker — a second, independent rAF loop — so any of: the ticker being
 * throttled, `gsap.ticker.lagSmoothing` interacting with the Lenis raf driver, or
 * the tween being created before the canvas had a loop, produced a scene that drew
 * fine while `raw` never moved. Advancing it here collapses that into one
 * invariant: if frames are being drawn, the camera is moving.
 */
export const intro = {
  raw: 0,
  interior: 0,
  playing: false,
  duration: 8.5,
  started: false,
  finished: false,
};

/** Fired on `window` once, the moment the camera parks in the seat. */
export const INTRO_LANDED = "cvm:intro-landed";

/**
 * Announce the landing. Idempotent, so the render loop can call it every frame
 * after the flight ends without spamming listeners.
 *
 * A DOM event rather than context or a callback prop: the copy that waits on this
 * (MainUI) is a *sibling* of the canvas under page.tsx, not a descendant, so there
 * is no shared provider to hang state off without restructuring the page. Listeners
 * that mount late can read `intro.finished` directly instead.
 *
 * The event is also the more robust of the two channels. Scene is loaded through
 * next/dynamic while MainUI is not, so the two reach this module by different routes
 * through the bundler; if it ever ended up duplicated across chunks, a shared
 * `intro.finished` would silently stop working while `window` stays common to both.
 */
export function landIntro() {
  if (intro.finished) return;
  intro.finished = true;
  intro.playing = false;
  window.dispatchEvent(new Event(INTRO_LANDED));
}

/* ------------------------------------------------------------
   The hero gate.

   Separate from `intro.finished` on purpose. `finished` is a fact about the
   camera — Scene reads it on mount to decide whether to fly or to park. This is
   a fact about the UI: "the copy is allowed to appear now". They are the same
   event 99% of the time, and deliberately not the same variable, because the
   hero also has a fallback timer for the case where the canvas never draws at
   all. That timer must be able to release the copy WITHOUT asserting that the
   camera landed — otherwise a slow first load would open the gate, mark the
   flight finished, and a scene that finally initialises ten seconds later would
   skip its entire flight and cut straight to the parked shot.

   Shaped as an external store (`subscribe` + snapshot) so the UI can read it
   with `useSyncExternalStore`. That is what keeps the server render and the
   client's first render in agreement: the server has no camera, so
   `getServerSnapshot` is always false and the held markup is the only thing it
   can produce. Mirroring this into component state with an effect would both
   cascade an extra render and require remembering the hydration rule by hand.
   ------------------------------------------------------------ */

export const heroGate = { open: false };

/** Fired on `window` once, when the hero copy is cleared to appear. */
export const HERO_GATE_OPEN = "cvm:hero-gate-open";

/** Release the hero copy. Idempotent. */
export function openHeroGate() {
  if (heroGate.open) return;
  heroGate.open = true;
  window.dispatchEvent(new Event(HERO_GATE_OPEN));
}

export function subscribeHeroGate(onChange: () => void): () => void {
  window.addEventListener(HERO_GATE_OPEN, onChange);
  return () => window.removeEventListener(HERO_GATE_OPEN, onChange);
}

export function heroGateIsOpen(): boolean {
  return heroGate.open;
}

/** Server snapshot: never open, because there is no flight to have landed. */
export function heroGateIsShut(): boolean {
  return false;
}

/** Jump straight to the parked shot — used when a remount inherits a finished flight. */
export function parkIntro() {
  intro.raw = 1;
  intro.playing = false;
}


