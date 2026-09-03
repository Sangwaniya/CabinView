"use client";

import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/* ============================================================
   The motion vocabulary. Two curves and two settles, and that is
   the whole list. A page that uses six easing curves reads as six
   different products stitched together.

   WHY THESE ARE CustomEase AND NOT `power3.out`
   The design system is specified in CSS cubic-beziers, and
   globals.css exposes them as `--ease-out-expo` and friends for
   CSS transitions. GSAP's named eases are a different family:
   `power4.out` is a pure quartic, and against
   cubic-bezier(0.16, 1, 0.3, 1) it is visibly slower off the mark
   and lands sooner — put a CSS transition next to a GSAP tween
   with those two and they drift apart within 200 ms.

   `CustomEase.create(id, "a,b,c,d")` with exactly four numbers is
   NOT an approximation: the parser prepends 0,0 and appends 1,1,
   which is precisely a CSS cubic-bezier's control-point form. So
   these names and the CSS custom properties are the same curve to
   the last decimal. Change one and change the other.

   All four bonus plugins used here (CustomEase, ScrollTrigger) are
   present and functional in the installed GSAP build.
   ============================================================ */

/** Entrances: fast commit, long settle. The workhorse. */
export const EASE_OUT_EXPO = "cvmOutExpo";
/** Slightly gentler entrance, for things that follow another move. */
export const EASE_OUT_QUART = "cvmOutQuart";
/** Reversible state: symmetric, so forward and back feel identical. */
export const EASE_IN_OUT_QUINT = "cvmInOutQuint";
/** Long-travel glide, for large surfaces changing position. */
export const EASE_GLIDE = "cvmGlide";

let registered = false;

/**
 * Idempotent. Called at the module scope of every component that tweens.
 *
 * It has to be a function rather than bare top-level statements because
 * `CustomEase.create` must have run before any tween NAMES one of these
 * curves, and module evaluation order across a bundle is not something to
 * bet the page's motion on. Calling it twice is free.
 */
export function registerMotion() {
  if (registered) return;
  registered = true;
  gsap.registerPlugin(CustomEase, ScrollTrigger);
  CustomEase.create(EASE_OUT_EXPO, "0.16,1,0.3,1");
  CustomEase.create(EASE_OUT_QUART, "0.25,1,0.5,1");
  CustomEase.create(EASE_IN_OUT_QUINT, "0.83,0,0.17,1");
  CustomEase.create(EASE_GLIDE, "0.32,0.72,0,1");
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/* ------------------------------------------------------------
   Settles. The sibling design project expresses these as springs;
   GSAP has no spring solver, so they are matched analytically
   rather than guessed.

   SETTLE was `{ stiffness: 320, damping: 26, mass: 0.55 }`. That is
   omega = sqrt(320/0.55) = 24.1 rad/s and zeta = 26/(2*sqrt(320*0.55))
   = 0.98 — critically damped, settling in roughly 4/(zeta*omega)
   = 0.17 s with no overshoot. `power3.out` over 0.34 s has the same
   shape: nearly all the distance covered early, arriving and stopping
   rather than ringing. Anything with `back` or `elastic` in the name
   would add the overshoot the original was specifically tuned to
   remove.
   ------------------------------------------------------------ */
export const SETTLE = { duration: 0.34, ease: "power3.out" } as const;

/** Slower settle for larger elements, where 0.34 s reads as a snap. */
export const SETTLE_SLOW = { duration: 0.5, ease: "power3.out" } as const;

/**
 * Scrub smoothing, in seconds of catch-up, for scroll-linked timelines.
 *
 * The design project springs its scroll progress at
 * `{ stiffness: 140, damping: 40 }` — overdamped, zeta 1.69, slow pole
 * 3.87 rad/s, so a time constant near 0.26 s. That is what turns a
 * wheel's quantized deltas into a ramp.
 *
 * This is deliberately shorter than 0.26, because THIS page already has
 * Lenis in front of it: `lerp: 0.1` at 60 fps is itself a ~0.17 s time
 * constant on the scroll position, and ScrollTrigger samples Lenis's
 * already-smoothed value. Stacking the full 0.26 s on top made the wave
 * keep travelling for a beat after the wheel stopped, which reads as lag
 * rather than as weight.
 */
export const SCRUB = 0.25;

/* ------------------------------------------------------------
   Reveals. `blur` is on the list for a reason: an entrance that
   only moves and fades reads as a slide, while one that also
   resolves out of blur reads as coming into focus — the second is
   what makes text feel like it is arriving rather than sliding in
   from off-screen.
   ------------------------------------------------------------ */

/** Scroll-triggered block entrance: brisk, because it answers an action. */
export const REVEAL_FROM = { y: 26, opacity: 0, filter: "blur(14px)" } as const;
export const REVEAL_TO = {
  y: 0,
  opacity: 1,
  filter: "blur(0px)",
  duration: 1.15,
  stagger: 0.09,
  ease: EASE_OUT_EXPO,
} as const;

/**
 * The hero's entrance, which is softer than the scroll reveals and stays
 * that way.
 *
 * A scroll reveal answers a deliberate action, so it can afford to be brisk.
 * The hero arrives unprompted onto a shot that has just come to rest after a
 * 14.98 m camera flight, and at the scroll-reveal values it snapped in hard
 * enough to undercut the landing. So: a longer, gentler curve, about a third
 * of the travel, and a third of the blur — it resolves rather than arrives.
 * `sine.out` rather than out-expo because the whole point is that nothing
 * decelerates sharply here.
 *
 * The delay is the other half of it. The camera's idle head-turn ramps in over
 * the last 6% of the flight, so at the moment of landing it is still settling;
 * waiting lets the copy follow the shot instead of racing it.
 *
 * These numbers were tuned against the flight and are NOT the design
 * project's hero values. Do not "unify" them.
 */
export const HERO_FROM = { y: 18, opacity: 0, filter: "blur(5px)" } as const;
export const HERO_TO = {
  y: 0,
  opacity: 1,
  filter: "blur(0px)",
  duration: 1.5,
  stagger: 0.16,
  ease: "sine.out",
  delay: 0.55,
} as const;

/** Clamp to 0..1. Used everywhere a scroll fraction is remapped. */
export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Linear remap of `v` from [a, b] into 0..1, clamped.
 *
 * `b === a` returns 0 rather than dividing — a degenerate window happens
 * whenever a dwell is tuned to zero, and NaN propagating into a transform
 * silently blanks the element instead of erroring anywhere useful.
 */
export function remap(v: number, a: number, b: number): number {
  return b === a ? 0 : clamp01((v - a) / (b - a));
}
