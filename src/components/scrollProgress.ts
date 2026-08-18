/**
 * Scroll progress, 0 at the top of the page and 1 at the bottom.
 *
 * A plain mutable module object rather than React state on purpose: ScrollTrigger
 * writes to it on every scroll event and the r3f render loop reads it inside
 * useFrame, so nothing here should ever trigger a React re-render.
 */
export const scroll = {
  /** 0..1 across the whole document. */
  progress: 0,
  /** Signed scroll velocity in progress-units per second, for motion blur-ish cues. */
  velocity: 0,
};
