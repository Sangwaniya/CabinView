import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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
import { REVEAL_FROM, REVEAL_TO, registerMotion, EASE_OUT_EXPO, prefersReducedMotion } from "@/lib/motion";

registerMotion();

/**
 * Universal helper to apply scroll-driven progressive card illumination.
 * Smoothly interpolates opacity, grayscale, brightness, scale, and glowing border.
 */
function applyCardColorState(
  el: HTMLElement | null,
  p: number,
  start: number,
  end: number,
  isFirst: boolean = false,
  glowColor: string = "rgba(255, 179, 64, 0.45)"
) {
  if (!el) return;

  if (isFirst) {
    el.style.opacity = "1";
    el.style.filter = "grayscale(0%) brightness(1)";
    el.style.transform = "scale(1)";
    el.style.borderColor = glowColor;
    el.style.boxShadow = `0 0 28px ${glowColor.replace("0.45", "0.15")}, inset 0 1px 1px rgba(255, 255, 255, 0.18)`;
    return;
  }

  if (p <= start) {
    el.style.opacity = "0.28";
    el.style.filter = "grayscale(100%) brightness(0.5)";
    el.style.transform = "scale(0.97)";
    el.style.borderColor = "rgba(255, 255, 255, 0.06)";
    el.style.boxShadow = "none";
    return;
  }

  if (p >= end) {
    el.style.opacity = "1";
    el.style.filter = "grayscale(0%) brightness(1)";
    el.style.transform = "scale(1)";
    el.style.borderColor = glowColor;
    el.style.boxShadow = `0 0 28px ${glowColor.replace("0.45", "0.15")}, inset 0 1px 1px rgba(255, 255, 255, 0.18)`;
    return;
  }

  const raw = (p - start) / (end - start);
  const t = Math.max(0, Math.min(1, raw));
  const eased = t * t * (3 - 2 * t);

  const opacity = 0.28 + 0.72 * eased;
  const grayscale = (1 - eased) * 100;
  const brightness = 0.5 + 0.5 * eased;
  const scale = 0.97 + 0.03 * eased;

  el.style.opacity = opacity.toFixed(3);
  el.style.filter = `grayscale(${grayscale.toFixed(1)}%) brightness(${brightness.toFixed(2)})`;
  el.style.transform = `scale(${scale.toFixed(4)})`;
  el.style.borderColor = eased > 0.35 ? glowColor : "rgba(255, 255, 255, 0.06)";
  el.style.boxShadow = eased > 0.35
    ? `0 0 ${Math.round(28 * eased)}px ${glowColor.replace("0.45", (0.15 * eased).toFixed(2))}`
    : "none";
}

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

      {/* Dark cosmos backdrop covering the static 3D canvas behind content sections */}
      <div className="relative w-full bg-[#070a12]/95 backdrop-blur-2xl">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-[#070a12] to-[#070a12]" />
        <CaptiveAudience />
        <CampaignStats onBookInventory={openModal} />
      </div>

      <div className="pointer-events-auto">
        <StickyStack
          backLabel="Hardware and technology"
          frontLabel="Book advertising space"
          frontId="book"
          soloDwell={1.2}
          lockedDwell={0.8}
          useCustomPhysics
          frontContainsGlass
          frontBackground={<StarsBackground />}
          back={<HardwarePanel />}
          front={<OfferPanel onSchedule={openModal} />}
        />
      </div>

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
  const cardRef = useRef<HTMLDivElement>(null);
  const eyebrowRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const ctx = gsap.context(() => {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (still) return;

      // Entrance motion for "The captive audience" header as it comes into focus
      // toggleActions: "play none none reverse" ensures heading stays visible while reading
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: trigger,
          start: "top 75%",
          end: "bottom top",
          toggleActions: "play none none reverse",
        },
      });

      if (cardRef.current) {
        tl.fromTo(
          cardRef.current,
          { opacity: 0.4, y: 32, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.85, ease: EASE_OUT_EXPO },
          0,
        );
      }

      if (eyebrowRef.current) {
        tl.fromTo(
          eyebrowRef.current,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.7, ease: EASE_OUT_EXPO },
          0.1,
        );
      }

      if (titleRef.current) {
        tl.fromTo(
          titleRef.current,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.85, ease: EASE_OUT_EXPO },
          0.18,
        );
      }
    }, triggerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={triggerRef} className="relative w-full h-[240vh] sm:h-[280vh] pointer-events-auto">
      <section
        id="audience"
        aria-label="The captive audience"
        className="sticky top-0 w-full h-[100svh] flex flex-col items-center justify-center px-4 pt-16 pb-4 sm:p-8"
      >
        <div className="relative mx-auto w-full max-w-4xl">
          <div
            ref={cardRef}
            className="scrim-radial bg-void/85 sm:bg-transparent backdrop-blur-xl sm:backdrop-blur-none border border-white/10 sm:border-transparent p-6 sm:p-12 text-center flex flex-col items-center rounded-3xl will-change-[transform,opacity] shadow-2xl sm:shadow-none"
          >
            <div ref={eyebrowRef} className="mb-3 sm:mb-6 will-change-[transform,opacity]">
              <span className="t-eyebrow text-signal text-xs sm:text-sm">The captive audience</span>
            </div>

            <h2
              ref={titleRef}
              className="text-3xl sm:text-5xl md:text-6xl font-medium tracking-tight mb-4 sm:mb-16 text-balance text-ink-1 will-change-[transform,opacity]"
            >
              20 Minutes of
              <br />
              Absolute Focus.
            </h2>

            <ScrubText 
              text={CAPTIVE_COPY} 
              className="text-base sm:text-xl md:text-2xl leading-relaxed max-w-2xl text-pretty"
              triggerRef={triggerRef}
              start="top top"
              end="bottom bottom"
              pin={false}
              startAt={0.06}
              endAt={0.88}
              spread={3.2}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function CampaignStats({ onBookInventory }: { onBookInventory?: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const card1Ref = useRef<HTMLDivElement>(null);
  const card2Ref = useRef<HTMLDivElement>(null);
  const card3Ref = useRef<HTMLDivElement>(null);
  const card4Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const stage = stageRef.current;
    if (!container || !stage) return;

    const still = prefersReducedMotion();
    const isMobile = window.matchMedia("(max-width: 639px)").matches;

    const ctx = gsap.context(() => {
      if (isMobile) {
        // Mobile phone screen motion logic:
        // Card 1 starts colorized in focus
        applyCardColorState(card1Ref.current, 1, 0, 1, true, "rgba(255, 179, 64, 0.45)");

        // Cards 2, 3, 4 start grayed out and dynamically illuminate as the user scrolls to each one
        const setupMobileCard = (cardEl: HTMLElement | null, glow: string) => {
          if (!cardEl) return;
          applyCardColorState(cardEl, 0, 0, 1, false, glow);
          ScrollTrigger.create({
            trigger: cardEl,
            start: "top 80%",
            end: "top 35%",
            scrub: true,
            onUpdate: (self) => {
              applyCardColorState(cardEl, self.progress, 0, 1, false, glow);
            },
          });
        };

        setupMobileCard(card2Ref.current, "rgba(255, 179, 64, 0.45)");
        setupMobileCard(card3Ref.current, "rgba(255, 179, 64, 0.45)");
        setupMobileCard(card4Ref.current, "rgba(37, 211, 102, 0.45)");
        return;
      }

      // Desktop: 100% untouched original logic
      // 1. Entrance animation: cards come in centre with smooth upward motion & scale
      if (!still) {
        gsap.fromTo(
          stage,
          { opacity: 0, y: 100, scale: 0.92 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: container,
              start: "top 85%",
              end: "top 18%",
              scrub: 0.25,
            },
          }
        );
      }

      // 2. Progressive card illumination one by one
      const updateCards = (p: number) => {
        // Card 1: Colorized from start
        applyCardColorState(card1Ref.current, p, 0.0, 0.05, true, "rgba(255, 179, 64, 0.45)");
        // Card 2: Colorizes from 0.08 to 0.35
        applyCardColorState(card2Ref.current, p, 0.08, 0.35, false, "rgba(255, 179, 64, 0.45)");
        // Card 3: Colorizes from 0.38 to 0.65
        applyCardColorState(card3Ref.current, p, 0.38, 0.65, false, "rgba(255, 179, 64, 0.45)");
        // Card 4: Colorizes from 0.68 to 0.95 (emerald accent)
        applyCardColorState(card4Ref.current, p, 0.68, 0.95, false, "rgba(37, 211, 102, 0.45)");
      };

      const trigger = ScrollTrigger.create({
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        scrub: still ? true : 0.2,
        onUpdate: (self) => {
          updateCards(self.progress);
        },
      });

      updateCards(trigger.progress);
    }, container);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-auto sm:h-[280vh] py-16 sm:py-0 pointer-events-auto"
    >
      <section
        aria-label="Campaign Statistics"
        className="relative sm:sticky sm:top-0 w-full h-auto sm:h-[100svh] flex flex-col items-center justify-center px-4 sm:px-8 overflow-visible sm:overflow-hidden"
      >
        <div ref={stageRef} className="w-full max-w-md sm:max-w-4xl mx-auto will-change-transform">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8">
            
            {/* CARD 1: Average Ride Duration */}
            <div
              ref={card1Ref}
              className="glass-card-light rounded-3xl p-5 sm:p-8 flex flex-col justify-between border border-white/10 transition-[border-color,box-shadow] duration-200"
            >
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
            <div
              ref={card2Ref}
              className="glass-card-light rounded-3xl p-5 sm:p-8 flex flex-col justify-between border border-white/10 transition-[border-color,box-shadow] duration-200"
            >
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
            <div
              ref={card3Ref}
              className="glass-card-light rounded-3xl p-5 sm:p-8 flex flex-col justify-between border border-white/10 transition-[border-color,box-shadow] duration-200"
            >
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
                  type="button"
                  onClick={onBookInventory || (() => document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' }))}
                  className="w-full py-3.5 bg-gradient-to-b from-white/10 to-white/5 border border-white/20 rounded-full text-white font-medium text-sm hover:bg-white/20 transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                >
                  Book Inventory
                </button>
              </div>
            </div>

            {/* CARD 4: Active Fleet */}
            <div
              ref={card4Ref}
              className="glass-card-light rounded-3xl p-5 sm:p-8 flex flex-col justify-between border border-white/10 transition-[border-color,box-shadow] duration-200"
            >
              <div>
                <div className="flex justify-between items-start mb-2">
                  <span className="t-eyebrow text-white/70">ACTIVE SCREENS</span>
                  <ArrowUpRight className="w-5 h-5 text-signal" />
                </div>
                <div className="t-num text-4xl sm:text-5xl font-medium text-white mb-6">
                  350+ <span className="text-2xl text-white/70">Autos</span>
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
                  +346
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>
    </div>
  );
}

/* ============================================================
   SECTION 3 — Hardware & Tech. Pinned back panel with 3 cards.
   ============================================================ */

function HardwarePanel() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const card1Ref = useRef<HTMLDivElement>(null);
  const card2Ref = useRef<HTMLDivElement>(null);
  const card3Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const stage = stageRef.current;
    if (!container || !stage) return;

    const still = prefersReducedMotion();
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    // Locate the parent StickyStack wrapper for synced scroll tracking
    const stackWrapper = container.closest<HTMLElement>("[style*='--stack-h']") || container;

    const ctx = gsap.context(() => {
      if (isMobile) {
        // Mobile: normal scroll flow with progressive card reveals
        applyCardColorState(card1Ref.current, 1, 0, 1, true, "rgba(255, 179, 64, 0.45)");
        
        if (card2Ref.current) {
          applyCardColorState(card2Ref.current, 0, 0, 1, false, "rgba(255, 179, 64, 0.45)");
          ScrollTrigger.create({
            trigger: card2Ref.current,
            start: "top 85%",
            end: "top 40%",
            scrub: true,
            onUpdate: (self) => {
              applyCardColorState(card2Ref.current, self.progress, 0, 1, false, "rgba(255, 179, 64, 0.45)");
            },
          });
        }

        if (card3Ref.current) {
          applyCardColorState(card3Ref.current, 0, 0, 1, false, "rgba(255, 179, 64, 0.45)");
          ScrollTrigger.create({
            trigger: card3Ref.current,
            start: "top 85%",
            end: "top 40%",
            scrub: true,
            onUpdate: (self) => {
              applyCardColorState(card3Ref.current, self.progress, 0, 1, false, "rgba(255, 179, 64, 0.45)");
            },
          });
        }
        return;
      }

      // Desktop: entrance animation + solo dwell scrub
      if (!still) {
        gsap.fromTo(
          stage,
          { opacity: 0, y: 90, scale: 0.94 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: stackWrapper,
              start: "top 85%",
              end: "top 18%",
              scrub: 0.25,
            },
          }
        );
      }

      // 2. Progressive card illumination during solo dwell
      // soloDwell is 1.2 out of 3.0 total stack height = 0.40 progress span
      const updateCards = (p: number) => {
        const localP = Math.min(1, p / 0.40);

        // Card 1: Colorized from start
        applyCardColorState(card1Ref.current, localP, 0.0, 0.05, true, "rgba(255, 179, 64, 0.45)");
        // Card 2: Colorizes from 0.12 to 0.48
        applyCardColorState(card2Ref.current, localP, 0.12, 0.48, false, "rgba(255, 179, 64, 0.45)");
        // Card 3: Colorizes from 0.52 to 0.88
        applyCardColorState(card3Ref.current, localP, 0.52, 0.88, false, "rgba(255, 179, 64, 0.45)");
      };

      const trigger = ScrollTrigger.create({
        trigger: stackWrapper,
        start: "top top",
        end: "bottom bottom",
        scrub: still ? true : 0.2,
        onUpdate: (self) => {
          updateCards(self.progress);
        },
      });

      updateCards(trigger.progress);
    }, container);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} id="hardware" className="relative px-6 sm:px-8">
      <div ref={stageRef} className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20 will-change-transform">
        {/* --- CARD 1: Copy & Tech Specs --- */}
        <div
          ref={card1Ref}
          className="scrim-radial p-6 sm:p-12 flex flex-col justify-center rounded-[2rem] border border-white/10 transition-[border-color,box-shadow] duration-200"
        >
          <span className="t-eyebrow mb-6 block text-signal">
            Hardware &amp; technology
          </span>
          <h2 className="t-h2 mb-6 text-balance text-ink-1">
            Cinema in the
            <br />
            Backseat.
          </h2>
          <p className="t-lead max-w-lg text-pretty text-ink-2">
            High-definition, glare-resistant smart screens positioned perfectly
            for the passenger&rsquo;s eye line. No buffering, no pixelation.
          </p>

          <ul className="mt-10 flex flex-col gap-px overflow-hidden rounded-[1.25rem] bg-white/[0.055]">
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

        {/* --- The screen itself and exterior ad placement --- */}
        <div className="flex flex-col gap-6 sm:gap-8">
          {/* --- CARD 2: Full-motion video screen --- */}
          <div ref={card2Ref} className="relative transition-[border-color,box-shadow] duration-200 rounded-[1.5rem]">
            <div className="plate glass-edge rounded-[1.5rem] relative aspect-16/10 overflow-hidden shadow-2xl border border-white/10">
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(130% 100% at 22% 12%, rgba(255,179,64,0.3) 0%, rgba(255,179,64,0.07) 38%, transparent 68%), linear-gradient(150deg, #1a1a1d 0%, #0a0a0b 100%)",
                }}
              />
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

            {/* Mount cue */}
            <div
              aria-hidden="true"
              className="mx-auto h-8 w-24 rounded-b-[0.75rem] bg-gradient-to-b from-white/[0.055] to-transparent"
            />
          </div>

          {/* --- CARD 3: Exterior Ad Poster --- */}
          <div
            ref={card3Ref}
            className="plate glass-edge rounded-[1.5rem] relative overflow-hidden shadow-2xl p-6 sm:p-8 mt-6 sm:-mt-12 z-20 mx-0 sm:mx-8 border border-white/10 transition-[border-color,box-shadow] duration-200"
          >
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
                Extend your reach beyond the cabin. Every ride features a high-visibility static poster on the vehicle&apos;s exterior, turning it into a moving billboard that captures the attention of the entire city.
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
        <LiquidGlass
          className="glass glass-edge rounded-[2rem] px-7 py-14 text-center sm:px-14 sm:py-20 shadow-2xl"
        >
          <span className="t-eyebrow mb-6 block text-signal">
            Own the inventory
          </span>

          <h2 className="t-h2 mb-8 text-balance text-ink-1">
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


