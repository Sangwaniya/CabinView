"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useSyncExternalStore } from "react";

import MagneticButton, { ArrowUpRight } from "@/components/MagneticButton";
import {
  EASE_IN_OUT_QUINT,
  EASE_OUT_EXPO,
  HERO_FROM,
  HERO_TO,
  SCRUB,
  registerMotion,
} from "@/lib/motion";
import {
  INTRO_LANDED,
  heroGateIsOpen,
  heroGateIsShut,
  intro,
  openHeroGate,
  subscribeHeroGate,
} from "@/components/introProgress";

registerMotion();

/* ============================================================
   Hero.

   Sits over the 3D rickshaw's opening flight, so it carries no
   surface of its own — only a radial scrim, sized to the text block,
   that buys legibility without cutting a visible rectangle out of the
   scene behind it.

   The headline is three words on three lines. Setting them as
   separate lines rather than letting them wrap is the point: the
   triple cadence IS the copy, and a wrap that puts "Unignorable.
   Unrivaled." on one line throws the rhythm away.

   THE GATE — the thing that makes this hero different from a normal one
   The copy does not animate in on mount. It waits for the camera to
   park in the rear seat, roughly 8.5 s in. Sequencing it after the
   flight rather than alongside it is the whole point: the flight is a
   long move from a rooftop view down into the cabin, and
   headline-sized text over the top of it means the visitor gets
   neither.

   Three independent ways in, because the flight and this component
   mount separately — Scene arrives through next/dynamic, this does
   not:
     1. the INTRO_LANDED event, which is the normal path;
     2. `intro.finished` read directly, for the case where the flight
        landed before this effect ran (a remount, or reduced motion on
        a fast machine);
     3. a fallback timer, for when the canvas never draws at all —
        WebGL unavailable, the GLB 404s, or the canvas throws during
        mount. Without it the hero would stay invisible forever. Copy
        arriving early on a broken scene beats copy that never
        arrives.

   The timer does NOT simply fire at the deadline: if the flight is
   mid-air it re-arms for exactly the time still needed, rather than
   pre-empting a move that is visibly working.

   LAYERING, WHICH IS LOAD-BEARING
   `.intro-hold` is a CSS class, and the exit parallax writes `opacity`
   inline. Inline beats class, so if both landed on the same element
   the parallax would reveal the copy mid-flight. They are on two
   nested elements instead: parallax outside, hold inside. The two
   opacities multiply, which is exactly the wanted behaviour.
   ============================================================ */

/**
 * How long to wait for the camera to report landing before showing the copy
 * anyway. A safety net, not a schedule.
 */
const HERO_FALLBACK_MS = 20_000;

const LINES = ["Unskippable.", "Unignorable.", "Unrivaled."] as const;

export interface HeroProps {
  /** Opens the lead-capture modal. */
  onBookDemo: () => void;
}

export default function Hero({ onBookDemo }: HeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const holdRef = useRef<HTMLDivElement>(null);
  const parallaxRef = useRef<HTMLDivElement>(null);
  const scrollCueRef = useRef<HTMLDivElement>(null);

  // Read as an external store rather than mirrored into state: the server has
  // no camera, so `heroGateIsShut` is the only markup it can correctly produce,
  // and this keeps the client's first render identical to it without a
  // setState-in-effect cascade.
  const landed = useSyncExternalStore(
    subscribeHeroGate,
    heroGateIsOpen,
    heroGateIsShut,
  );

  /* --- The gate. Runs once; opens the shared flag, which re-renders this
         component through the store above and lets the reveal effect below
         run. --- */
  useEffect(() => {
    if (heroGateIsOpen()) return;

    let timer = 0;
    const arm = (ms: number) => {
      timer = window.setTimeout(() => {
        // Mid-flight, so frames ARE being drawn and it will land on its own.
        // Re-arm for the time it still needs plus a small margin.
        if (intro.playing) {
          arm(((1 - intro.raw) * intro.duration + 0.5) * 1000);
          return;
        }
        openHeroGate();
      }, ms);
    };

    const onLanded = () => {
      window.clearTimeout(timer);
      openHeroGate();
    };

    if (intro.finished) {
      // Landed before this mounted. Opening the gate here is a plain function
      // call into a module singleton, not a setState — the store notifies and
      // React re-renders, with no effect-cascade lint problem and no extra
      // commit relative to the event path.
      openHeroGate();
      return;
    }

    window.addEventListener(INTRO_LANDED, onLanded, { once: true });
    arm(HERO_FALLBACK_MS);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(INTRO_LANDED, onLanded);
    };
  }, []);

  /* --- The reveal. Only ever runs once the gate is open. --- */
  useEffect(() => {
    if (!landed) return;
    const hold = holdRef.current;
    const section = sectionRef.current;
    if (!hold || !section) return;

    let frame = 0;

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>("[data-hero-item]", hold);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      // Hop off the current frame. The landing is announced from inside R3F's
      // useFrame, and dropping a class plus building a fromTo (which reads
      // computed styles for its start values) forces a style recalc — landing
      // that in the same frame as a WebGL draw is how you get a hitch on the
      // single most visible frame of the page.
      frame = requestAnimationFrame(() => {
        hold.classList.remove("intro-hold");
        gsap.fromTo(
          items,
          still ? { opacity: 0 } : HERO_FROM,
          still
            ? { opacity: 1, duration: 0.6, stagger: 0.08, ease: "none" }
            : { ...HERO_TO },
        );

        if (scrollCueRef.current) {
          gsap.fromTo(
            scrollCueRef.current,
            { opacity: 0 },
            {
              opacity: 1,
              duration: 1.2,
              delay: 1.6,
              ease: EASE_OUT_EXPO,
            },
          );
        }

        // The scroll indicator's loop. This is the one animation that must
        // genuinely STOP under reduced motion rather than merely shorten — a
        // permanently oscillating element is the exact vestibular trigger the
        // setting exists for.
        const bar = scrollCueRef.current?.querySelector("[data-scroll-bar]");
        if (bar && !still) {
          gsap.fromTo(
            bar,
            { y: -16 },
            {
              y: 48,
              duration: 2.2,
              ease: EASE_IN_OUT_QUINT,
              repeat: -1,
              repeatDelay: 0.4,
              delay: 1.6,
            },
          );
        }

        // Exit parallax. The hero drifts up slightly slower than the scroll and
        // fades, so the 3D layer behind it is revealed rather than merely
        // scrolled past. Small values — a depth cue, not an effect. Created
        // here, after the hold class is gone, so its inline opacity can never
        // win over the hold.
        if (parallaxRef.current && !still) {
          const exit = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: "bottom top",
              scrub: SCRUB,
              invalidateOnRefresh: true,
            },
          });
          exit.to({}, { duration: 1 }, 0);
          exit.to(parallaxRef.current, { y: 90, duration: 1 }, 0);
          exit.to(parallaxRef.current, { opacity: 0, duration: 0.72 }, 0);
        }

        // The reveal changed nothing about page height, but the sections below
        // measure against a layout that only settles once fonts and the canvas
        // are in. One refresh here is cheap and removes a class of "trigger
        // fires 200px late" bug.
        ScrollTrigger.refresh();
      });
    }, sectionRef);

    return () => {
      cancelAnimationFrame(frame);
      ctx.revert();
    };
  }, [landed]);

  return (
    <section
      ref={sectionRef}
      aria-label="Introduction"
      className="relative flex min-h-[100dvh] items-center justify-center px-6 py-32 pointer-events-auto sm:px-8"
    >
      {/* Parallax layer — outer. Written to by the exit scrub. */}
      <div
        ref={parallaxRef}
        className="relative mx-auto w-full max-w-5xl text-center"
      >
        {/* Hold layer — inner. `.intro-hold` lives here and nowhere else. */}
        <div ref={holdRef} className="intro-hold flex flex-col items-center">
          <div 
            className="w-full max-w-3xl p-10 sm:p-14 flex flex-col items-center text-center rounded-[32px] border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.4)]" 
            style={{ 
              opacity: ready ? 1 : 0, 
              transition: 'opacity 1.2s ease-out',
              background: 'linear-gradient(145deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%)',
              boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.15), 0 12px 40px rgba(0,0,0,0.5)'
            }}
          >
            {/* Eyebrow. */}
            <div data-hero-item className="mb-10 sm:mb-12">
              <span className="plate glass-edge t-eyebrow inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-ink-2">
                <span
                  aria-hidden="true"
                  className="relative flex h-1.5 w-1.5 items-center justify-center"
                >
                  <span className="absolute h-full w-full rounded-full bg-signal" />
                  {/* The ping is a CSS animation, so the reduced-motion media
                      query in globals.css already neutralises it — no JS branch,
                      and therefore no hydration mismatch. */}
                  <span className="absolute h-full w-full animate-ping rounded-full bg-signal opacity-60 [animation-duration:2.4s] motion-reduce:animate-none" />
                </span>
                Now live across the city
              </span>
            </div>

            {/* Headline. Each line is its own stagger child, so the three-beat
                cadence of the copy is also the cadence of the animation — which
                is what makes the tricolon land. No gradient text: the rhythm
                carries it, and keeping amber out of the headline means the accent
                still reads as a signal where it does appear (eyebrow, ember wave,
                CTA glow) rather than as decoration. It also avoids
                `background-clip: text` inside a filter-animated subtree, which
                renders blank in WebKit. */}
            <h1 className="t-display text-balance text-ink-1">
              {LINES.map((line) => (
                <span data-hero-item key={line} className="block">
                  {line}
                </span>
              ))}
            </h1>

            <p
              data-hero-item
              className="t-lead mt-8 max-w-xl text-pretty text-ink-2 sm:mt-10"
            >
              The future of digital out-of-home advertising is here.
            </p>

            <div data-hero-item className="mt-12 sm:mt-14">
              <MagneticButton
                onClick={onBookDemo}
                variant="primary"
                icon={<ArrowUpRight />}
              >
                Book a Live Demo
              </MagneticButton>
            </div>
          </div>
        </div>
      </div>

      {/* Scroll affordance. Absolutely positioned so it cannot participate in
          the centring of the text block above, and outside the hold layer so
          its own fade-in is independent. Starts at opacity 0 in CSS, which is
          the server-correct state. */}
      <div
        ref={scrollCueRef}
        aria-hidden="true"
        className="absolute bottom-10 left-1/2 -translate-x-1/2 opacity-0"
      >
        <div className="flex flex-col items-center gap-3">
          <span className="t-eyebrow text-ink-4">Scroll</span>
          <span className="relative block h-12 w-px overflow-hidden bg-ink-4/40">
            <span
              data-scroll-bar
              className="absolute inset-x-0 top-0 block h-4 bg-signal"
            />
          </span>
        </div>
      </div>
    </section>
  );
}
