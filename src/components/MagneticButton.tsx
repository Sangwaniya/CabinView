"use client";

import gsap from "gsap";
import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { registerMotion } from "@/lib/motion";

registerMotion();

/* ============================================================
   MagneticButton.

   Three things make this feel physical rather than scripted:

   1. The button leans toward the cursor while it is nearby, at a
      fraction of the cursor's own displacement. The pull is
      rubber-banded, so it resists further the harder you pull — a
      linear pull would let the button slide arbitrarily far and
      break the illusion of mass.

   2. Every value is driven through `gsap.quickTo`, so the motion is
      interruptible by construction: yank the cursor across the
      button and it re-targets from wherever it currently is instead
      of restarting from a logical origin and visibly jumping.

   3. Press feedback fires on pointer-DOWN, not on click. Waiting for
      the release is the single most common way a button ends up
      feeling dead.

   WHY quickTo AND NOT gsap.to
   `gsap.to` allocates a tween per call. A pointermove fires up to
   once per frame, so that is a tween object, a property lookup and a
   target parse every 16 ms, and each new tween also *replaces* the
   last — which means the velocity is thrown away and the motion
   micro-stutters. `quickTo` returns a reusable setter bound to one
   long-lived tween: it re-targets in place, so the button carries
   its momentum through a direction change. That is the whole
   difference between "springy" and "twitchy".

   Magnetism is a pointer affordance and is switched off entirely for
   coarse pointers and for `prefers-reduced-motion` — the checks live
   in an effect, so nothing branches during render and there is no
   hydration mismatch.
   ============================================================ */

type Variant = "primary" | "secondary" | "whatsapp";

export interface MagneticButtonProps {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: Variant;
  icon?: ReactNode;
  className?: string;
  /** Peak displacement in px at the edge of the pull field. */
  strength?: number;
  ariaLabel?: string;
  newTab?: boolean;
}

/** Progressive resistance. Approaches `max` asymptotically, never reaches it. */
function rubberband(offset: number, max: number): number {
  const constant = 0.72;
  return (offset * max * constant) / (max + constant * Math.abs(offset));
}

/**
 * The shell's settle.
 *
 * Matched to the design system's `{ stiffness: 320, damping: 26, mass: 0.55 }`:
 * omega = 24.1 rad/s at zeta = 0.98, so critically damped with a ~0.17 s settle.
 * `power2.out` over 0.35 s tracks that closely and, crucially, has no overshoot
 * — the button must arrive and stop, not wobble around the cursor as if on a
 * spring-loaded arm.
 */
const PULL = { duration: 0.35, ease: "power2.out" } as const;

export default function MagneticButton({
  children,
  href,
  onClick,
  variant = "primary",
  icon,
  className = "",
  strength = 14,
  ariaLabel,
  newTab = false,
}: MagneticButtonProps) {
  // Typed as the supertype so one ref serves both the <a> and the <button>
  // branch. React's ref callbacks are contravariant in the element type, so
  // this needs no cast at either use site.
  const shellRef = useRef<HTMLElement | null>(null);
  const iconRef = useRef<HTMLSpanElement | null>(null);

  /**
   * The quickTo setters, and whether magnetism applies at all.
   *
   * Held in a ref rather than state because the pointer handler reads them at
   * up to 60 Hz and they must never be a render dependency. `enabled: false`
   * until the effect has checked the media queries, which also means the very
   * first pointermove on a touch device is a no-op rather than a jump.
   */
  const magnet = useRef<{
    enabled: boolean;
    x?: gsap.QuickToFunc;
    y?: gsap.QuickToFunc;
    ix?: gsap.QuickToFunc;
    iy?: gsap.QuickToFunc;
  }>({ enabled: false });

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    // Captured now, not read in the cleanup. By the time cleanup runs React may
    // already have detached the icon, and killing tweens of `null` would leave
    // a live quickTo tween writing to a removed node.
    const iconEl = iconRef.current;
    const targets = iconEl ? [shell, iconEl] : [shell];

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    const apply = () => {
      const on = fine.matches && !still.matches;
      magnet.current.enabled = on;
      if (!on) {
        // Snap home rather than tweening: this fires on a media-query change,
        // which is a settings change or a device rotation, not an interaction.
        gsap.set(targets, { x: 0, y: 0 });
      }
    };

    // Built once and reused for the lifetime of the button. The inner icon
    // travels at 0.55x the shell — that difference is what creates internal
    // kinetic tension instead of the whole button sliding as one rigid block.
    magnet.current.x = gsap.quickTo(shell, "x", PULL);
    magnet.current.y = gsap.quickTo(shell, "y", PULL);
    if (iconEl) {
      magnet.current.ix = gsap.quickTo(iconEl, "x", PULL);
      magnet.current.iy = gsap.quickTo(iconEl, "y", PULL);
    }

    apply();
    fine.addEventListener("change", apply);
    still.addEventListener("change", apply);
    return () => {
      fine.removeEventListener("change", apply);
      still.removeEventListener("change", apply);
      gsap.killTweensOf(targets);
    };
  }, []);

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent) => {
      const m = magnet.current;
      const shell = shellRef.current;
      if (!m.enabled || !shell) return;

      // Measured against the CURRENT rect, which is already displaced by the
      // pull. That is deliberate: it makes the pull self-limiting, because as
      // the button leans toward the cursor the measured offset shrinks. Using
      // an untransformed origin instead gives a stiffer, more mechanical feel.
      const rect = shell.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const px = rubberband(dx * 0.42, strength);
      const py = rubberband(dy * 0.42, strength);

      m.x?.(px);
      m.y?.(py);
      m.ix?.(px * 0.55);
      m.iy?.(py * 0.55);
    },
    [strength],
  );

  const release = useCallback(() => {
    const m = magnet.current;
    m.x?.(0);
    m.y?.(0);
    m.ix?.(0);
    m.iy?.(0);
    if (shellRef.current) {
      gsap.to(shellRef.current, { scale: 1, ...PULL, overwrite: "auto" });
    }
  }, []);

  const press = useCallback((down: boolean) => {
    if (!shellRef.current) return;
    // Tweened rather than set through a CSS :active rule so it shares the
    // magnet's timing curve and the two cannot fight over the transform.
    // `overwrite: "auto"` so a rapid press/release does not stack tweens.
    gsap.to(shellRef.current, {
      scale: down ? 0.972 : 1,
      duration: 0.34,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, []);

  const base =
    "group relative inline-flex items-center gap-3 rounded-full font-medium " +
    "transition-colors duration-500 ease-out-expo " +
    "select-none will-change-transform pointer-events-auto";

  const sizing = icon ? "pl-7 pr-1.5 py-1.5" : "px-7 py-3.5";

  const variants: Record<Variant, string> = {
    // Solid light-on-dark. The one true primary on the page.
    primary:
      "liquid-glass-surface text-ink-1 text-[0.9375rem] tracking-[-0.011em] " +
      "hover:bg-white/20",
    // Glass-look. The user requested liquid glass for buttons.
    secondary:
      "liquid-glass-surface text-ink-1 text-[0.9375rem] tracking-[-0.011em] " +
      "hover:bg-white/20",
    // WhatsApp
    whatsapp:
      "liquid-glass-surface text-ink-1 text-[0.9375rem] tracking-[-0.011em] " +
      "shadow-[0_0_0_1px_rgba(37,211,102,0.22)_inset] " +
      "hover:shadow-[0_0_0_1px_rgba(37,211,102,0.42)_inset]",
  };

  const content = (
    <>
      {/* Border-glow on hover. A masked ring, so the glow sits on the edge
          itself rather than blooming as a box-shadow halo — halos on dark
          backgrounds read as cheap. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full opacity-0 transition-opacity duration-700 ease-out-expo group-hover:opacity-100"
        style={{
          background:
            variant === "whatsapp"
              ? "linear-gradient(130deg, rgba(37,211,102,0.5), transparent 42%)"
              : "linear-gradient(130deg, rgba(255,179,64,0.55), transparent 42%)",
          WebkitMask:
            "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          maskComposite: "exclude",
          padding: 1,
        }}
      />

      <span className="relative z-10 whitespace-nowrap">{children}</span>

      {icon ? (
        <span
          ref={iconRef}
          aria-hidden="true"
          className={
            "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full " +
            "transition-colors duration-500 ease-out-expo will-change-transform " +
            (variant === "primary"
              ? "bg-white text-void"
              : "bg-white/[0.07] group-hover:bg-white/[0.13]")
          }
        >
          {icon}
        </span>
      ) : null}
    </>
  );

  const shared = {
    onPointerMove: handlePointerMove,
    onPointerLeave: release,
    onPointerDown: () => press(true),
    onPointerUp: () => press(false),
    onPointerCancel: release,
    className: `${base} ${sizing} ${variants[variant]} ${className}`,
    "aria-label": ariaLabel,
  };

  if (href) {
    return (
      <a
        ref={(node) => {
          shellRef.current = node;
        }}
        href={href}
        {...shared}
        {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      ref={(node) => {
        shellRef.current = node;
      }}
      type="button"
      onClick={onClick}
      {...shared}
    >
      {content}
    </button>
  );
}

/* ------------------------------------------------------------
   Icons. Hairline strokes at 1.25 — thick-stroke icon sets read as
   generic instantly. Sized in em so they track the label.
   ------------------------------------------------------------ */

export function ArrowUpRight() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-[0.95em] w-[0.95em] transition-transform duration-500 ease-out-expo group-hover:translate-x-[2px] group-hover:-translate-y-[2px]"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 17 17 7M17 7H8M17 7v9" />
    </svg>
  );
}

export function WhatsAppGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-[1em] w-[1em]"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

export function CalendarGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-[1em] w-[1em]"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}
