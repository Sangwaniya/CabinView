"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useMemo, useRef, type RefObject } from "react";

import { SCRUB, registerMotion } from "@/lib/motion";

registerMotion();

/* ============================================================
   ScrubText — scroll-linked word illumination.

   WHY OPACITY AND NOT COLOR
   The obvious implementation animates each word's `color` from grey
   to white. That is the wrong tool: `color` is not a compositor
   property, so forty words re-running style and paint on every
   scroll frame will drop frames on a mid-range phone — and on this
   page the compositor is already handing a full-viewport WebGL
   canvas to the GPU every frame.

   Instead every word is rendered in the FINAL colour (near-white)
   and only its `opacity` is driven. White at 0.2 opacity over an
   OLED-black background is perceptually identical to dark grey — the
   effect is the same, and opacity is handled entirely on the
   compositor thread. Zero layout, zero paint, per frame.

   WHY THE RANGES OVERLAP
   Mapping word i to a discrete slice of progress makes words snap on
   one at a time like a loading bar. Giving each word a window ~2.6
   words wide means three or four are always mid-transition, which
   reads as a continuous wave of light travelling through the
   sentence rather than a counter incrementing.

   THE LEADING EDGE
   Each word also carries an amber overlay whose opacity peaks as the
   word ignites and falls once it is lit — a filament coming up to
   temperature. That is what stops the effect reading as a plain
   fade. It costs one extra opacity channel per word, still no paint.

   HOW IT IS DRIVEN
   One paused GSAP timeline holding every word's tween at its own
   position, scrubbed by a single ScrollTrigger. One trigger and one
   timeline for the whole paragraph rather than one per word: forty
   triggers all measuring the same element is forty rect reads on
   every refresh, and they cannot be kept in phase with each other.
   ============================================================ */

export interface ScrubTextProps {
  text: string;
  className?: string;
  /** Progress at which the first word begins to light. */
  startAt?: number;
  /** Progress by which the last word is fully lit. */
  endAt?: number;
  /** Window width in "words". Higher = softer, more overlapping wave. */
  spread?: number;
  /** Optional custom trigger element */
  triggerRef?: RefObject<any>;
  /** Optional custom start position */
  start?: string;
  /** Optional custom end position */
  end?: string;
  /** Optional pin element or boolean to pin the trigger itself */
  pin?: boolean | RefObject<any>;
}

export default function ScrubText({
  text,
  className = "",
  startAt = 0.05,
  endAt = 0.90,
  spread = 3.2,
  triggerRef,
  start,
  end,
  pin,
}: ScrubTextProps) {
  const containerRef = useRef<HTMLParagraphElement>(null);

  // Split on whitespace, keeping nothing but the words
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      const lit = gsap.utils.toArray<HTMLElement>("[data-word]", root);
      const embers = gsap.utils.toArray<HTMLElement>("[data-ember]", root);
      if (!lit.length) return;

      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: triggerRef?.current || root,
          start: start || "top 85%",
          end: end || "bottom 25%",
          scrub: still ? true : SCRUB,
          invalidateOnRefresh: true,
          pin: typeof pin === "boolean" ? pin : (pin?.current || false),
        },
      });

      const step = (endAt - startAt) / words.length;

      lit.forEach((el, i) => {
        const wordStart = startAt + i * step;
        const wordEnd = Math.min(1, wordStart + step * spread);
        const duration = Math.max(1e-4, wordEnd - wordStart);

        // Word base illumination: from subtle dormant to brilliant radiant white
        tl.fromTo(
          el,
          { opacity: 0.2, y: still ? 0 : 3 },
          { opacity: 1, y: 0, duration },
          wordStart,
        );

        const ember = embers[i];
        if (ember) {
          // Vibrant chromatic ignition: word heats up to full glowing amber (1.0), then leaves a warm golden presence (0.25)
          tl.fromTo(
            ember,
            { opacity: 0, scale: 0.96 },
            { opacity: 1, scale: 1.04, duration: duration * 0.45, ease: "power1.out" },
            wordStart,
          ).to(
            ember,
            { opacity: 0.25, scale: 1, duration: duration * 0.55, ease: "power1.inOut" },
            wordStart + duration * 0.45,
          );
        }
      });

      // Pad the timeline to exactly 1. Every word's window is clamped to end at
      // or before 1, so without this the total duration is wherever the final
      // tween happened to stop — and the scrub would then map the paragraph's
      // whole scroll span onto a shorter timeline, lighting the last word early
      // and holding it. Tweening a throwaway object for `duration: 1` is GSAP's
      // idiom for reserving time with no side effects.
      tl.to({}, { duration: 1 }, 0);
    }, containerRef);

    // Sections above this one reveal on their own triggers and change height as
    // they do, which moves this paragraph. One refresh after mount re-measures
    // against the settled layout.
    ScrollTrigger.refresh();

    // gsap.context reverts its own tweens AND its ScrollTriggers, which matters
    // under StrictMode's double-mount: otherwise every word ends up with two
    // timelines fighting over its opacity.
    return () => ctx.revert();
  }, [words, startAt, endAt, spread]);

  return (
    <p ref={containerRef} className={className}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`}>
          <span className="relative inline-block whitespace-pre">
            <span
              data-word
              className="inline-block text-ink-1 opacity-20 will-change-[opacity,transform]"
            >
              {word}
            </span>

            {/* Ember overlay. aria-hidden — it is the same glyphs again and
                must not be read out twice. `left-0 top-0` rather than `inset-0`
                so the box is sized by its own text and cannot be stretched by
                the parent's inline box. */}
            <span
              data-ember
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 inline-block text-signal opacity-0 will-change-[opacity,transform] drop-shadow-[0_0_12px_rgba(255,179,64,0.75)] font-medium"
            >
              {word}
            </span>
          </span>
          {/* Real space, outside the positioned wrapper, so wrapping and text
              selection behave exactly as in normal prose. */}
          {index < words.length - 1 ? " " : null}
        </span>
      ))}
    </p>
  );
}
