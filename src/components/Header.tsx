"use client";

import gsap from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import LeadGenModal from "@/components/LeadGenModal";
import MagneticButton, { ArrowUpRight } from "@/components/MagneticButton";
import { EASE_OUT_EXPO, registerMotion } from "@/lib/motion";
import {
  heroGateIsOpen,
  heroGateIsShut,
  subscribeHeroGate,
} from "@/components/introProgress";

registerMotion();

/* ============================================================
   Header.

   THIS IS THE ONE PLACE ON THE PAGE WHERE REAL GLASS IS FREE
   `backdrop-filter` makes the compositor re-sample everything behind
   the element, and behind everything here is a WebGL canvas repainting
   every frame — so that sample is retaken every frame whether the
   element moved or not. That cost is why every scrolling surface on
   this page uses the opaque `.plate` fill instead.

   The header is `position: fixed` and never moves after its entrance.
   It is on screen the entire session, it is small, and it is the first
   piece of chrome a visitor reads — which makes it the single best
   place to spend the one backdrop sample the page can afford. Hence a
   floating capsule rather than a full-bleed bar: a capsule has a
   perimeter on all four sides, so the refracting bezel is actually
   visible instead of running off the edges of the viewport.

   IT WAITS FOR THE FLIGHT, LIKE THE HERO DOES
   The opening 8.5 s is a camera move from a rooftop view down into the
   cabin. Chrome sitting over it during that shot is the one thing that
   would make it read as a website playing a video rather than as the
   page itself arriving. So the header holds behind `.intro-hold` — the
   same CSS gate the hero copy uses, which also keeps the nav out of the
   tab order while it is invisible — and animates in on the shared hero
   gate.

   `.intro-hold` sits on the fixed <header> and the tween writes to the
   inner wrapper, never the same element: inline styles beat class
   rules, so a tween touching `opacity` on the gated element itself
   could reveal the chrome mid-flight.
   ============================================================ */

/** Where the nav links point. Both resolve inside the sticky stack. */
const NAV = [
  { label: "Audience", href: "#audience" },
  { label: "Hardware", href: "#hardware" },
] as const;

export default function Header() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const holdRef = useRef<HTMLElement>(null);

  // Same store the hero reads. Server snapshot is always "shut", which is the
  // only state the server can be right about — there is no camera there.
  const landed = useSyncExternalStore(
    subscribeHeroGate,
    heroGateIsOpen,
    heroGateIsShut,
  );

  useEffect(() => {
    if (!landed) return;
    const hold = holdRef.current;
    const bar = barRef.current;
    if (!hold || !bar) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Next frame, not this one: the landing is announced from inside the render
    // loop, and dropping a class plus reading computed styles for a fromTo
    // forces a style recalc. Landing that in the same frame as a WebGL draw
    // hitches the most visible frame on the page.
    const frame = requestAnimationFrame(() => {
      hold.classList.remove("intro-hold");
      gsap.fromTo(
        bar,
        still ? { opacity: 0 } : { y: -18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: still ? 0.5 : 1.1,
          // Behind the hero copy, so the eye goes to the headline first and
          // finds the navigation already there when it looks up.
          delay: still ? 0 : 0.75,
          ease: still ? "none" : EASE_OUT_EXPO,
        },
      );
    });

    return () => {
      cancelAnimationFrame(frame);
      gsap.killTweensOf(bar);
    };
  }, [landed]);

  return (
    <>
      {/* `pointer-events-none` on the bar and `-auto` on its contents, so the
          gutter either side of the capsule does not swallow clicks meant for
          the page underneath. */}
      <header
        ref={holdRef}
        className="intro-hold pointer-events-none fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 sm:pt-5"
      >
        <div ref={barRef} className="mx-auto max-w-6xl">
          <div
            className="liquid-glass-surface pointer-events-auto flex items-center justify-between gap-3 py-2.5 pl-5 pr-2.5 sm:gap-6 sm:pl-6 sm:pr-3 rounded-[26px]"
          >
            {/* --- Wordmark. Two weights of the same colour rather than a
                    gradient: `background-clip: text` renders blank in WebKit
                    inside a filtered subtree, and this one lives inside a
                    backdrop-filtered element. --- */}
            <Link
              href="/"
              className="group flex shrink-0 items-baseline gap-1.5 text-[0.9375rem] tracking-[-0.02em]"
            >
              <span className="font-medium text-ink-1">Cabin View</span>
              <span className="text-ink-3 transition-colors duration-500 ease-out-expo group-hover:text-ink-2">
                Media
              </span>
            </Link>

            <div className="flex items-center gap-1 sm:gap-2">
              {/* Section links are hidden on small screens: the sticky stack
                  collapses to ordinary sections below `md`, so the anchors
                  still resolve — there is just no room for them next to the
                  CTA, and the CTA is the one that matters. */}
              <nav
                aria-label="Sections"
                className="hidden items-center gap-1 md:flex"
              >
                {NAV.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="rounded-full px-3.5 py-2 text-[0.8125rem] tracking-[-0.008em] text-ink-2 transition-colors duration-500 ease-out-expo hover:bg-white/[0.055] hover:text-ink-1"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <MagneticButton
                onClick={() => setIsModalOpen(true)}
                variant="primary"
                icon={<ArrowUpRight />}
              >
                Book a demo
              </MagneticButton>
            </div>
          </div>
        </div>
      </header>

      <LeadGenModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}
