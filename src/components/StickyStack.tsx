"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";

import { SCRUB, registerMotion } from "@/lib/motion";

registerMotion();

/* ============================================================
   StickyStack — the deck-of-cards pin.

   HOW THE PIN WORKS (no JS involved in the pinning itself)
   Both panels are `position: sticky; top: 0` siblings inside one
   tall wrapper. The back panel pins when its top reaches the
   viewport top. The front panel sits lower in normal flow, so
   continued scrolling carries it up over the pinned back panel until
   it pins too, seated on top.

   That is the entire mechanism and it is pure CSS — so the pin
   cannot drift, cannot desync from the scrollbar, and survives a
   dropped frame. ScrollTrigger's own `pin: true` would instead
   position: fixed the panel and translate a spacer, which on this
   page has a specific extra cost: the pinned element gets a new
   containing block, and the fixed WebGL canvas behind it is exactly
   the sort of thing that then re-composites. JS here drives only the
   decoration: the back panel receding, and the front panel's
   blur-reveal.

   ONE THING THAT MUST NOT CHANGE ELSEWHERE
   `globals.css` sets `overflow-x: clip` on html/body. If that ever
   becomes `hidden`, the browser computes `overflow-y` as `auto`,
   <body> becomes a scroll container, and sticky then resolves
   against THAT instead of the viewport — the whole stack silently
   stops pinning. One keyword, no error message.

   WHY THE DWELL SPACER EXISTS
   Two adjacent 100dvh sticky siblings give the back panel no solo
   moment — the front panel's top edge starts at the viewport bottom,
   so it begins covering on the first pixel of scroll and the visitor
   never gets to read the back panel at all. The spacer between them
   pushes the front panel down in flow, buying the back panel
   `soloDwell` of viewport-height scrolling entirely to itself.

   THE GEOMETRY (all values in dvh; viewport = 100)
     back panel .......... 100
     spacer .............. soloDwell
     front panel ......... 100
     wrapper height ...... 200 + soloDwell + lockedDwell

   From that, the scroll positions fall out exactly:
     front begins covering at ....... soloDwell
     front fully seated at .......... soloDwell + 100
     both unpin at .................. wrapperHeight - 100

   The back panel's recede is derived from those numbers rather than
   hardcoded, so retuning the dwells keeps the animation in sync
   automatically instead of silently drifting out of it.

   WHY IT COLLAPSES BELOW `md`
   A pinned 100dvh panel with `overflow: hidden` cannot fit this much
   content on a 375x667 phone — the spec rows and the screen mockup
   get silently clipped and the visitor simply never sees them. A
   deck-of-cards stack is a large-viewport affordance; below `md`
   both panels become ordinary stacked sections in normal flow with
   their own vertical padding.

   The collapse is done in CSS (`md:` variants), not JS, so it is
   correct on the very first paint with no flash and no hydration
   branch. The `matchMedia` read below gates only the decorative
   transforms, which are additive — a frame without them looks like a
   plain section, not a broken one.
   ============================================================ */

export interface StickyStackProps {
  back: ReactNode;
  front: ReactNode;
  /**
   * Scroll distance, in viewport heights, that the back panel holds alone
   * before the front panel starts to cover it.
   */
  soloDwell?: number;
  /**
   * Scroll distance both panels stay pinned after the front is seated —
   * reading time for the front panel before release.
   */
  lockedDwell?: number;
  backLabel?: string;
  frontLabel?: string;
  /** Anchor id on the front panel, for in-page links. */
  frontId?: string;
  /**
   * Set when the front panel contains a `backdrop-filter` surface (LiquidGlass).
   *
   * This is not a style toggle — it is a correctness switch, and the reason is
   * worth stating in full because nothing about it produces an error.
   *
   * `backdrop-filter` samples the page behind the element only as far back as
   * the nearest ancestor that forms a *backdrop root*, and per Filter Effects an
   * element forms one if it has a `filter`, `opacity` < 1, a mask, `clip-path`,
   * a non-normal `mix-blend-mode`, `contain: paint`, `isolation: isolate` — or a
   * `will-change` naming any of those. The front panel's inner wrapper is an
   * ancestor of everything in `front`, so all three parts of its default reveal
   * are disqualifying:
   *
   *   - the blur tween, because GSAP leaves end values inline and therefore
   *     leaves `filter: blur(0px)` on the element permanently;
   *   - the opacity tween, transiently while it is below 1 — which on a scrubbed
   *     timeline is the entire time the panel is arriving, so the glass would
   *     visibly snap from flat to refracting at the instant it seats;
   *   - `will-change: opacity` in the class list, which forms a backdrop root on
   *     its own, before any tween runs at all.
   *
   * So when this is set the panel arrives on `scale` alone. `transform` is not
   * on the backdrop-root list — the backdrop simply travels with the element,
   * which is what a real pane of glass would do — and the occluding surface
   * behind the content still crossfades, so the layering cue is unchanged. What
   * is lost is the blur-into-focus and the fade; what is kept is a surface that
   * actually refracts. That is the trade the design asks for.
   */
  frontContainsGlass?: boolean;
  /** Custom background to render behind the front panel. */
  frontBackground?: ReactNode;
  /** Use custom physics lerp for the front panel (fast in, hold, fast out). */
  useCustomPhysics?: boolean;
}


export default function StickyStack({
  back,
  front,
  soloDwell = 0.6,
  lockedDwell = 0.5,
  backLabel,
  frontLabel,
  frontId,
  frontContainsGlass = false,
  frontBackground,
  useCustomPhysics = false,
}: StickyStackProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const backInnerRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLElement>(null);
  const frontInnerRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  // Everything below is in viewport-height units.
  const wrapperVh = 2 + soloDwell + lockedDwell;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const frontEl = frontRef.current;
    if (!wrapper || !frontEl) return;

    const ctx = gsap.context(() => {
      const stacked = window.matchMedia("(min-width: 48rem)").matches;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!stacked) return; // below md there is no stack to decorate

      // Reduced motion still gets the opacity crossfade — it aids comprehension
      // of the layering and is not vestibular. Travel, scale and blur go.
      const decorate = !still;

      // The wrapper's sticky travel is (wrapperHeight - 1 viewport) of actual
      // scrolling, which is what "top top" -> "bottom bottom" spans.
      const travelVh = wrapperVh - 1;
      const coverStart = soloDwell / travelVh;
      const coverEnd = (soloDwell + 1) / travelVh;

      /* --- BACK PANEL: pushed back and dimmed across exactly the span in which
             it is actually being covered. A timeline of total duration 1 with
             the tween placed at `coverStart` reproduces the design's clamped
             [coverStart, coverEnd] remap directly, and the padding tween holds
             the tail so nothing continues past coverEnd. --- */
      if (backInnerRef.current) {
        const recede = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: wrapper,
            start: "top top",
            end: "bottom bottom",
            scrub: still ? true : SCRUB,
            invalidateOnRefresh: true,
          },
        });
        recede.to({}, { duration: 1 }, 0);
        recede.to(
          backInnerRef.current,
          decorate
            ? {
                // Negative y = receding from the viewer, consistent with the
                // scale-down. Both together read as depth; either alone reads
                // as a glitch.
                scale: 0.93,
                opacity: 0.26,
                y: -40,
                duration: coverEnd - coverStart,
              }
            : { opacity: 0.26, duration: coverEnd - coverStart },
          coverStart,
        );
      }

      /* --- FRONT PANEL: its own driver, independent of the dwell values, so
             the reveal timing never changes when the dwells are retuned.
             0 when its top edge is at the viewport bottom (about to enter), 1
             when its top edge reaches the viewport top (seated).

             A sticky element's rect reports its STUCK position once pinned, so
             this saturates at 1 and holds there for as long as the panel stays
             pinned — exactly the behaviour wanted. --- */
      const enter = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: frontEl,
          start: "top bottom",
          end: "top top",
          scrub: still ? true : SCRUB,
          invalidateOnRefresh: true,
        },
      });
      enter.to({}, { duration: 1 }, 0);

      if (surfaceRef.current) {
        // The occluding surface fades in WITH the panel, so the back panel is
        // not abruptly hidden behind an opaque sheet the instant the front
        // panel enters the viewport. Kept even under reduced motion: it is the
        // layering cue, not a flourish.
        enter.fromTo(
          surfaceRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.55 },
          0,
        );
      }

      if (frontInnerRef.current) {
        if (useCustomPhysics) {
          // Bypassing GSAP timelines for frontInnerRef to use custom buttery physics
          let targetProgress = 0;
          let currentProgress = 0;
          
          const power3Out = (t: number) => 1 - Math.pow(1 - t, 3);
          const power3In = (t: number) => Math.pow(t, 3);
          
          ScrollTrigger.create({
            trigger: wrapper,
            start: "top bottom",
            end: "bottom top",
            onUpdate: (self) => {
              targetProgress = self.progress;
            }
          });

          const tick = () => {
            currentProgress += (targetProgress - currentProgress) * 0.08;
            
            // Map progress across the entire StickyStack wrapper scroll distance
            // 0 -> 1 total progress.
            // Fast come in during coverStart -> coverEnd
            // Stay in center during the rest
            // Fast scroll up at the very end
            const START = coverStart * 0.7; 
            const IN_END = coverEnd;
            const HOLD_END = 0.85;
            const OUT_END = 0.98;
            
            const p = currentProgress;
            let y = -1;
            let scale = 0.95;
            let opacity = 0;
            
            if (p < START) {
              y = 1;
              opacity = 0;
            } else if (p < IN_END) {
              const t = (p - START) / (IN_END - START);
              const eased = power3Out(t);
              y = 1 - eased;
              opacity = eased;
              scale = 0.95 + (eased * 0.05);
            } else if (p < HOLD_END) {
              y = 0;
              opacity = 1;
              scale = 1;
            } else if (p < OUT_END) {
              const t = (p - HOLD_END) / (OUT_END - HOLD_END);
              const eased = power3In(t);
              y = -(eased * 1);
              opacity = 1 - eased;
              scale = 1 - (eased * 0.05);
            } else {
              y = -1;
              opacity = 0;
            }
            
            if (frontInnerRef.current) {
              frontInnerRef.current.style.opacity = opacity.toString();
              frontInnerRef.current.style.transform = `translateY(${y * 100}%) scale(${scale})`;
            }
            
            (frontInnerRef.current as any)._rafId = requestAnimationFrame(tick);
          };
          tick();
        } else if (frontContainsGlass) {
          // Scale only — see the `frontContainsGlass` docs. Under reduced motion
          // even the scale goes, which leaves the frontInner wrapper completely
          // untouched: no inline filter, no inline opacity, no transform. The
          // surface crossfade above is then the whole reveal, which is the
          // correct reduced-motion answer anyway.
          if (decorate) {
            enter.fromTo(
              frontInnerRef.current,
              { scale: 0.975 },
              { scale: 1, duration: 0.85 },
              0,
            );
          }
        } else if (decorate) {
          // Blur completes at 0.72 so the copy is fully sharp slightly BEFORE
          // the panel seats. Text still resolving at the moment it stops moving
          // reads as a rendering delay rather than an intentional reveal.
          enter.fromTo(
            frontInnerRef.current,
            { filter: "blur(14px)", opacity: 0, scale: 0.975 },
            { filter: "blur(0px)", duration: 0.72 },
            0,
          );
          enter.to(frontInnerRef.current, { opacity: 1, duration: 0.4 }, 0);
          enter.to(frontInnerRef.current, { scale: 1, duration: 0.85 }, 0);
        } else {
          enter.fromTo(
            frontInnerRef.current,
            { opacity: 0 },
            { opacity: 1, duration: 0.4 },
            0,
          );
        }
      }
    }, wrapperRef);

    // The wrapper is sized in dvh, and on mobile browsers dvh changes when the
    // URL bar collapses. `invalidateOnRefresh` on each trigger handles the
    // recompute; this one call settles the initial measurement after the
    // reveals above have finished changing the page height.
    ScrollTrigger.refresh();

    return () => {
      if (frontInnerRef.current && (frontInnerRef.current as any)._rafId) {
        cancelAnimationFrame((frontInnerRef.current as any)._rafId);
      }
      ctx.revert();
    };
  }, [wrapperVh, soloDwell, lockedDwell, frontContainsGlass, useCustomPhysics]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-auto md:h-[var(--stack-h)]"
      // Cast rather than a computed key: CSSProperties has no index signature,
      // so a custom property needs the assertion.
      style={{ "--stack-h": `${wrapperVh * 100}dvh` } as CSSProperties}
    >
      {/* ---------- BACK PANEL ---------- */}
      <section
        aria-label={backLabel}
        className="relative py-24 md:sticky md:top-0 md:z-10 md:flex md:h-[100dvh] md:items-center md:overflow-hidden md:py-0"
      >
        <div ref={backInnerRef} className="w-full will-change-transform">
          {back}
        </div>
      </section>

      {/* ---------- DWELL SPACER ----------
          Pure scroll distance on desktop; removed on mobile, where the panels
          are ordinary stacked sections. */}
      <div
        aria-hidden="true"
        className="hidden md:block md:h-[var(--solo-h)]"
        style={{ "--solo-h": `${soloDwell * 100}dvh` } as CSSProperties}
      />

      {/* ---------- FRONT PANEL ----------
          `z-20` is explicit rather than inherited from paint order, because the
          back panel's transform creates its own stacking context. */}
      <section
        ref={frontRef}
        id={frontId}
        aria-label={frontLabel}
        className="relative py-24 md:sticky md:top-0 md:z-20 md:flex md:h-[100dvh] md:items-center md:overflow-hidden md:py-0"
      >
        {/* Occluding surface. Must be near-opaque on desktop: a translucent
            front panel shows the dimmed back panel through it and the stack
            reads as a ghosting artifact rather than as depth. On mobile there
            is nothing behind it to occlude, so it is a plain scrim at full
            opacity — hence the un-animated `opacity-100` default, which the
            desktop timeline overrides from 0. */}
        <div ref={surfaceRef} aria-hidden="true" className="absolute inset-0 opacity-100">
          <div className="absolute inset-0 bg-void/[0.86]" />
          <div className="scrim-radial absolute inset-0" />
          {frontBackground}
        </div>

        {/* `will-change` names only the properties actually tweened, and that is
            not a micro-optimisation: `will-change: opacity` and
            `will-change: filter` each form a backdrop root on their own, before
            any tween exists, so listing them when the panel holds glass would
            break it exactly as thoroughly as the tweens would. `transform` is
            safe on both counts. */}
        <div
          ref={frontInnerRef}
          className={
            frontContainsGlass
              ? "relative w-full will-change-transform"
              : "relative w-full will-change-[transform,opacity,filter]"
          }
        >
          {front}
        </div>
      </section>
    </div>
  );
}
