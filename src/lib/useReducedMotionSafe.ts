"use client";

import { useEffect, useState } from "react";

/* ============================================================
   useReducedMotionSafe — an SSR-deterministic reduced-motion read.

   THE HYDRATION TRAP THIS EXISTS TO AVOID
   The obvious implementation reads `matchMedia` during render with
   a lazy `useState` initializer. That reports `false` on the server
   but the user's real setting on the very first client render, so
   any RENDERED output branched on it — a style, a class, a prop —
   makes the server HTML and the client's first render disagree.
   React discards the tree and logs a hydration error.

   This hook returns `false` on the server AND on the first client
   render, so the two always agree. It upgrades to the real value in
   an effect, which runs after hydration has committed — a
   post-hydration re-render is legal and silent.

   THE COST, AND WHY IT IS ACCEPTABLE HERE
   A reduced-motion user gets one frame of the un-reduced initial
   state. That is invisible in practice because the initial state of
   every entrance on this page is `opacity: 0` — there is nothing to
   see in that frame. It is specifically NOT acceptable to gate a
   large visible layout difference this way; for those, branch in
   CSS with a media query, which the server can express.

   NOTE FOR THIS CODEBASE SPECIFICALLY
   This is a *render-time* read. Code that only needs the value
   inside an effect or a callback should call `matchMedia` directly
   and skip the extra render — Scene.tsx and SmoothScrolling.tsx
   both do, correctly.
   ============================================================ */

export function useReducedMotionSafe(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return reduced;
}
