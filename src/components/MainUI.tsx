"use client";

import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";

import Hero from "@/components/Hero";
import LeadGenModal from "@/components/LeadGenModal";
import MagneticButton, {
  CalendarGlyph,
  WhatsAppGlyph,
} from "@/components/MagneticButton";
import ScrubText from "@/components/ScrubText";
import StickyStack from "@/components/StickyStack";
import LiquidGlass from "@/components/LiquidGlass";
import { ArrowUpRight, CheckCircle2, Package, Users } from "lucide-react";
import StarsBackground from "@/components/StarsBackground";
import { REVEAL_FROM, REVEAL_TO, registerMotion } from "@/lib/motion";

registerMotion();

/* ============================================================
   The page copy, laid over the 3D cabin.

   LAYER MODEL, bottom to top
     z-0   Scene ............... fixed WebGL canvas, the rickshaw
     z-10  this ................ scrolls, fully transparent
     z-50  Header .............. fixed
     z-100 preloader ........... inside Scene

   Nothing in here declares an opaque page background. A section that
   needs legibility earns it with a radial scrim or with the `.plate`
   material, both of which let the 3D layer read through. `bg-zinc-950`
   on <body> is what used to defeat all of this.

   WHICH SURFACE GOES WHERE — a performance decision, not a taste one
   `backdrop-filter` makes the compositor re-sample everything behind
   the element, and behind everything here is a canvas repainting every
   frame. So the sample is retaken every frame whether the element
   moved or not.

     LiquidGlass  refracting, Chromium-only, gated on intersection.
                  Fixed or pinned surfaces only. Used twice: the stats
                  group and the offer card — both of which sit still
                  while they are on screen.
     .plate       the same look via a semi-opaque fill, zero per-frame
                  cost. Everything that scrolls or lives inside a
                  transformed subtree, which is nearly everything else.

   The pinned panels are a special case worth stating: a `position:
   sticky` element is genuinely stationary while pinned, so glass is
   legitimate there — but StickyStack also runs a scale/opacity scrub
   on the BACK panel's subtree, so only the FRONT panel qualifies.
   ============================================================ */

const CAPTIVE_COPY =
  "Internet ads are skipped in 3 seconds. Billboards are passed in a blur. " +
  "Welcome to hyper-conversion. Passengers experience your entire product demo, " +
  "start to finish, from the comfort of their seat.";

/** Pre-filled so the first message already says what it is about. */
const WHATSAPP_HREF =
  "https://wa.me/918930147788?text=Hi%20CabinView%20—%20I%27d%20like%20to%20discuss%20ad%20space.";


/** Spec rows for the hardware panel. Same reasoning as STATS. */
const SPECS = [
  { spec: "Interior", value: "High-definition interactive display" },
  { spec: "Exterior", value: "High-visibility rear ad placement" },
  { spec: "Playback", value: "Seamless offline capability" },
] as const;

export default function MainUI() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const openModal = useCallback(() => setIsModalOpen(true), []);
  const closeModal = useCallback(() => setIsModalOpen(false), []);

  return (
    <div className="relative z-10 flex w-full flex-col bg-transparent pointer-events-none">
      {/* Skip link. The sticky stack puts a lot of scroll distance between
          landmarks, so keyboard users get a direct route to the conversion
          point. `.glass` is correct here and almost nowhere else: it is fixed
          and stationary, and only exists while focused. */}
      <a
        href="#book"
        className="glass glass-edge sr-only rounded-full px-5 py-2.5 text-sm text-ink-1 pointer-events-auto focus-visible:not-sr-only focus-visible:fixed focus-visible:left-6 focus-visible:top-6 focus-visible:z-[60]"
      >
        Skip to booking
      </a>

      <Hero onBookDemo={openModal} />

      <CaptiveAudience />
      <CampaignStats />

      <div className="pointer-events-auto">
        <StickyStack
          backLabel="Hardware and technology"
          frontLabel="Book advertising space"
          frontId="book"
          soloDwell={0.6}
          lockedDwell={2.0}
          useCustomPhysics
          frontContainsGlass
          frontBackground={<StarsBackground />}
          back={<HardwarePanel />}
          front={<OfferPanel onSchedule={openModal} />}
        />
      </div>

      <Colophon />

      <LeadGenModal isOpen={isModalOpen} onClose={closeModal} />
    </div>
  );
}

/* ============================================================
   Shared: a scroll-triggered block reveal.

   Marks up with `data-reveal`. y + opacity + blur, staggered, on one shared
   trigger per block — two triggers on the same element means two rect reads per
   refresh and no guarantee they stay in phase.

   `toggleActions: "play reverse play reverse"` rather than `once: true`, which
   is the behaviour this page already shipped with: scrolling back up
   un-reveals, so a second pass down re-plays. On a page whose whole premise is
   a held camera shot, content that stays put once seen makes the scroll feel
   like it stopped doing anything.

   ONE PLACEMENT RULE, AND IT IS NOT NEGOTIABLE
   Never put `data-reveal` on an ancestor of a LiquidGlass. Both `opacity` below
   1 and any `filter` at all make an element a *backdrop root*, which is
   precisely the thing that stops a descendant's `backdrop-filter` from sampling
   the page behind it — and GSAP leaves its end values inline, so a finished blur
   reveal leaves `filter: blur(0px)` sitting on the element FOREVER. The glass
   would refract nothing, permanently, with nothing logged anywhere.

   Reveal the glass surface's CONTENTS instead, which is what the stats group
   below does. Descendants of a glass surface are unaffected — the constraint
   runs upward only.
   ============================================================ */
function useBlockReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>("[data-reveal]", root);
      if (!items.length) return;

      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: "top 75%",
          end: "bottom 25%",
          toggleActions: "play reverse play reverse",
        },
      });

      tl.fromTo(
        items,
        still ? { opacity: 0 } : REVEAL_FROM,
        still
          ? { opacity: 1, duration: 0.5, stagger: 0.05, ease: "none" }
          : { ...REVEAL_TO },
        0,
      );
    }, ref);

    return () => ctx.revert();
  }, []);

  return ref;
}


/* ============================================================
   SECTION 2 — The Captive Audience.

   The headline arrives on a conventional reveal; the paragraph below it is
   scroll-scrubbed word by word. The contrast between the two is deliberate —
   it tells the visitor that the paragraph is something they are driving, which
   is what makes them keep scrolling through it.
   ============================================================ */

function CaptiveAudience() {
  const triggerRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={triggerRef} className="relative w-full h-[400svh] pointer-events-auto">
      <section
        id="audience"
        aria-label="The captive audience"
        className="sticky top-0 w-full h-[100svh] flex flex-col items-center justify-center px-6 sm:px-8"
      >
        <div className="relative mx-auto w-full max-w-4xl">
          <div className="scrim-radial p-8 sm:p-12 text-center flex flex-col items-center rounded-3xl">
            <div className="mb-6">
              <span className="t-eyebrow text-signal">The captive audience</span>
            </div>

            <h2 className="t-h2 mb-16 text-balance text-ink-1 sm:mb-24 liquid-glass-text">
              20 Minutes of
              <br />
              Absolute Focus.
            </h2>

            <ScrubText 
              text={CAPTIVE_COPY} 
              className="t-body max-w-3xl text-pretty"
              triggerRef={triggerRef}
              start="top top"
              end="bottom bottom"
              pin={false}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function CampaignStats() {
  return (
    <section aria-label="Campaign Statistics" className="relative px-6 mt-40 pb-32 pointer-events-auto sm:px-8 sm:mt-64 sm:pb-40">
      <div className="w-full max-w-4xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 sm:gap-16">
          
          {/* CARD 1: Average Ride Duration */}
          <div className="glass-card-light rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <span className="t-eyebrow text-white/70">AVERAGE RIDE DURATION</span>
                <ArrowUpRight className="w-5 h-5 text-signal" />
              </div>
              <div className="t-num text-4xl sm:text-5xl font-medium text-white mb-6">
                20 <span className="text-2xl text-white/70">min</span>
              </div>
            </div>
            
            {/* Chart mockup */}
            <div className="flex items-end gap-1 h-16 mb-4">
              {[40, 60, 45, 80, 50, 70, 90, 65, 85, 100, 75, 95, 60, 80, 55, 90].map((h, i) => (
                <div key={i} className="flex-1 bg-signal/80 rounded-t-sm" style={{ height: `${h}%` }} />
              ))}
            </div>
            
            {/* Progress bar area */}
            <div className="flex items-center justify-between text-xs font-medium text-white/90 bg-white/10 rounded-full px-4 py-2 mt-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-signal" />
                Absolute Focus
              </div>
              <span className="text-white/60">High Engagement</span>
            </div>
          </div>

          {/* CARD 2: Viewable Impressions */}
          <div className="glass-card-light rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <span className="t-eyebrow text-white/70">VIEWABLE IMPRESSIONS</span>
                <ArrowUpRight className="w-5 h-5 text-signal" />
              </div>
              <div className="t-num text-4xl sm:text-5xl font-medium text-white mb-6">
                100%
              </div>
            </div>
            
            <div className="flex items-center justify-between text-xs text-white/80 bg-white/5 border border-white/10 rounded-full px-4 py-2.5 mb-6 shadow-inner">
              <span>Guaranteed Delivery</span>
              <span className="text-white">Zero ad-blockers</span>
            </div>

            {/* Slider mockup */}
            <div className="flex items-center gap-3 bg-white/5 rounded-full p-2 border border-white/5">
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="flex-1 h-3 bg-black/20 rounded-full overflow-hidden flex">
                 <div className="h-full bg-signal/80 w-full" style={{ boxShadow: '0 0 10px rgba(255,179,64,0.5)' }}></div>
              </div>
            </div>
          </div>

          {/* CARD 3: Skip Buttons */}
          <div className="glass-card-light rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <span className="t-eyebrow text-white/70">SKIP BUTTONS</span>
                <ArrowUpRight className="w-5 h-5 text-signal" />
              </div>
              <div className="t-num text-4xl sm:text-5xl font-medium text-white mb-6">
                0
              </div>
            </div>
            
            <div className="flex items-center gap-4 mb-6 mt-auto">
              <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-white/10 border border-white/10">
                 <Package className="w-5 h-5 text-white/70" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2 text-sm text-white/70">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500" /> Unskippable Format
                </div>
                <div className="text-white font-medium text-sm mt-0.5">Immersive, Full-screen</div>
              </div>
            </div>

            <div className="mt-6">
              <button 
                onClick={() => document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' })}
                className="w-full py-3.5 bg-gradient-to-b from-white/10 to-white/5 border border-white/20 rounded-full text-white font-medium text-sm hover:bg-white/20 transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
              >
                Book Inventory
              </button>
            </div>
          </div>

          {/* CARD 4: Active Fleet */}
          <div className="glass-card-light rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <span className="t-eyebrow text-white/70">ACTIVE SCREENS</span>
                <ArrowUpRight className="w-5 h-5 text-signal" />
              </div>
              <div className="t-num text-4xl sm:text-5xl font-medium text-white mb-6">
                500+ <span className="text-2xl text-white/70">Autos</span>
              </div>
            </div>
            
            <div className="inline-flex items-center gap-2 text-xs font-medium text-white/90 bg-white/10 border border-white/10 rounded-full px-4 py-2 self-start mb-8 mt-auto">
              <div className="w-1.5 h-1.5 rounded-full bg-whatsapp shadow-[0_0_8px_rgba(37,211,102,0.8)]" />
              All Live & Reporting
            </div>

            {/* Avatars mockup */}
            <div className="flex items-center mt-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="w-10 h-10 rounded-full bg-white/20 border-2 border-white/10 -ml-2 first:ml-0 flex items-center justify-center backdrop-blur-md">
                  <Users className="w-4 h-4 text-white/60" />
                </div>
              ))}
              <div className="w-10 h-10 rounded-full bg-black/40 border-2 border-white/10 -ml-2 flex items-center justify-center text-xs font-medium text-white backdrop-blur-md">
                +496
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}

/* ============================================================
   SECTION 3 — Hardware & Tech. The pinned back panel.
   ============================================================ */

function HardwarePanel() {
  return (
    // `id` sits on the panel rather than on StickyStack's wrapper because the
    // wrapper spans 3.1 viewports — jumping to its top is exactly right, and
    // that is where this element resolves to, since it is inside the first
    // sticky child.
    <div id="hardware" className="relative px-6 sm:px-8">
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
        {/* --- Copy --- */}
        <div className="scrim-radial p-8 sm:p-12 flex flex-col justify-center rounded-[2rem]">
          <span className="t-eyebrow mb-6 block text-signal">
            Hardware &amp; technology
          </span>
          <h2 className="t-h2 mb-8 text-balance text-ink-1 liquid-glass-text">
            Cinema in the
            <br />
            Backseat.
          </h2>
          <p className="t-lead max-w-lg text-pretty text-ink-2">
            High-definition, glare-resistant smart screens positioned perfectly
            for the passenger&rsquo;s eye line. No buffering, no pixelation.
          </p>

          <ul className="mt-12 flex flex-col gap-px overflow-hidden rounded-[1.25rem] bg-white/[0.055]">
            {SPECS.map((row) => (
              <li
                key={row.spec}
                className="plate flex items-baseline justify-between gap-6 px-5 py-4"
              >
                <span className="t-eyebrow text-ink-3">{row.spec}</span>
                <span className="text-right text-[0.9375rem] tracking-[-0.011em] text-ink-1">
                  {row.value}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* --- The screen itself and exterior ad placement. --- */}
        <div className="flex flex-col gap-8">
          <div className="relative">
            <div className="plate glass-edge rounded-[1.5rem] relative aspect-16/10 overflow-hidden shadow-2xl">
              {/* Screen content stand-in. Swap for the real creative or a
                  looping video when assets land — this is the same slot the
                  3D screen in the cabin shows. */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(130% 100% at 22% 12%, rgba(255,179,64,0.3) 0%, rgba(255,179,64,0.07) 38%, transparent 68%), linear-gradient(150deg, #1a1a1d 0%, #0a0a0b 100%)",
                }}
              />
              {/* Specular sweep — the reflection off a real glass front.
                  Static, angled, low opacity; a moving one would compete with
                  the panel's own entrance. */}
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(118deg, transparent 32%, rgba(255,255,255,0.07) 46%, rgba(255,255,255,0.015) 54%, transparent 66%)",
                }}
              />
              <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-8">
                <span className="t-eyebrow mb-2 text-signal">Your creative</span>
                <span className="text-xl font-medium tracking-[-0.025em] text-ink-1 sm:text-2xl">
                  Full-motion video,
                  <br />
                  start to finish.
                </span>
              </div>
            </div>

            {/* Mount cue: implies the screen is fixed to something, which is what
                makes it read as installed hardware rather than a floating slab. */}
            <div
              aria-hidden="true"
              className="mx-auto h-8 w-24 rounded-b-[0.75rem] bg-gradient-to-b from-white/[0.055] to-transparent"
            />
          </div>

          {/* --- Exterior Ad Poster --- */}
          <div className="plate glass-edge rounded-[1.5rem] relative overflow-hidden shadow-2xl p-6 sm:p-8 -mt-12 z-20 mx-4 sm:mx-8">
            <div
              className="absolute inset-0 opacity-50 pointer-events-none"
              style={{
                background: "radial-gradient(circle at 100% 0%, rgba(255,179,64,0.15) 0%, transparent 60%)"
              }}
            />
            <div className="relative z-10">
              <span className="t-eyebrow mb-2 text-signal">Exterior placement</span>
              <span className="block text-xl font-medium tracking-[-0.025em] text-ink-1 sm:text-2xl mb-3">
                City-Wide Visibility
              </span>
              <p className="text-[0.9375rem] text-ink-2 leading-relaxed">
                Extend your reach beyond the cabin. Every ride features a high-visibility static poster on the vehicle's exterior, turning it into a moving billboard that captures the attention of the entire city.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   SECTION 4 — The Offer. The front panel that seats over section 3.
   ============================================================ */

function OfferPanel({ onSchedule }: { onSchedule: () => void }) {
  return (
    <div className="relative px-6 sm:px-8">
      <div className="relative mx-auto max-w-3xl">
        {/* The one card on the page, and real liquid glass. The front panel is
            `position: sticky` and StickyStack runs no transform on it once
            seated, so it is genuinely stationary while visible — which is the
            condition glass requires. Every other surface here is `.plate`.

            Outside Chromium this degrades to blur(10px); with reduced
            transparency it becomes an opaque plate. Both are handled in
            LiquidGlass and globals.css, not here. */}
        <LiquidGlass
          className="glass glass-edge rounded-[2rem] px-7 py-14 text-center sm:px-14 sm:py-20 shadow-2xl"
        >
          <span className="t-eyebrow mb-6 block text-signal">
            Own the inventory
          </span>

          {/* No gradient text: this headline lives inside a filter-animated
              subtree, and `background-clip: text` under an animated `filter`
              renders blank in WebKit. The couplet carries itself. */}
          <h2 className="t-h2 mb-8 text-balance text-ink-1 liquid-glass-text">
            Own the Fleet.
            <br />
            Own the City.
          </h2>

          <p className="t-lead mx-auto mb-14 max-w-lg text-pretty text-ink-2">
            Rent premium ad space by the hour, day, or month.
          </p>

          {/* Dual CTA. WhatsApp is listed first because it is the lower-friction
              path and the one most buyers in this market will actually take —
              but it is styled as the quieter of the two, so the page still
              expresses a preference for a scheduled call. */}
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <MagneticButton
              href={WHATSAPP_HREF}
              variant="whatsapp"
              icon={<WhatsAppGlyph />}
              newTab
              ariaLabel="Chat with Cabin View Media on WhatsApp (opens in a new tab)"
              className="w-full justify-between sm:w-auto sm:justify-start"
            >
              Chat on WhatsApp
            </MagneticButton>

            {/* Opens the lead form rather than jumping to an anchor: there is
                no separate scheduling page on this site, and a CTA that
                scrolls to nothing is worse than no CTA. */}
            <MagneticButton
              onClick={onSchedule}
              variant="primary"
              icon={<CalendarGlyph />}
              className="w-full justify-between sm:w-auto sm:justify-start"
            >
              Schedule a Call
            </MagneticButton>
          </div>

          {/* Risk-reducer. One line, quiet, directly under the CTAs — the
              position where hesitation actually happens. */}
          <p className="mt-8 text-[0.8125rem] tracking-[-0.005em] text-ink-3">
            No minimum spend on pilot campaigns · Live dashboard from day one
          </p>
        </LiquidGlass>
      </div>
    </div>
  );
}

/* ============================================================
   Colophon.

   Two jobs, and it is worth being explicit about both.

   1. The model credit. Required by the licence — CC-BY-4.0 needs
      visible credit plus a link to the source and to the licence, and
      a note of what was changed. Values are taken verbatim from the
      GLB's own asset.extras. DO NOT REMOVE without swapping the GLB
      for one we own.

   2. A normal-flow block after the sticky stack. Without one, the
      final panel unpins against the document end and the last scroll
      feels like hitting a wall. The site footer follows this in
      layout.tsx, but this block is what absorbs the release.
   ============================================================ */

function Colophon() {
  return (
    <section className="relative px-6 py-20 pointer-events-auto sm:px-8" />
  );
}
