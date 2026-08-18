"use client";

import gsap from "gsap";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Cal, { getCalApi } from "@calcom/embed-react";

import { EASE_OUT_EXPO, registerMotion } from "@/lib/motion";

registerMotion();

/* ============================================================
   LeadGenModal — the page's one conversion form.

   RESTYLED, BUT MOSTLY IT WAS THE BEHAVIOUR THAT NEEDED WORK
   The dialog is the highest-stakes surface on the site and it was
   missing every affordance a dialog is expected to have: no Escape, no
   focus trap, no focus restore, no `role="dialog"`, no scroll lock, and
   an unlabelled backdrop that swallowed the page. All of that is here
   now, and none of it is optional — a keyboard user who tabs out of an
   open modal into the page behind it is simply lost.

   WHY IT IS `.glass` AND NOT LiquidGlass
   The dialog is fixed and stationary, so refraction would be legitimate
   — but the backdrop it would sample is a near-opaque scrim, and
   refracting a flat wash produces nothing at all except cost. The
   scrim itself carries the blur; the card sits on it as a plate.

   Z-INDEX
   z-90: above the header (z-50), below the preloader (z-100). The
   preloader has to stay on top because it exists to hide a scene that
   is not ready, and a dialog cannot be opened before then anyway.

   THE SUBMIT PATHS ARE STILL PLACEHOLDERS
   `wa.me/1234567890` and the cal.com link are not real. They are left
   as they were rather than invented, but they are now single named
   constants instead of inline strings, so there is exactly one place to
   change when the real ones arrive.
   ============================================================ */

/** TODO: replace with the real business number before launch. */
const WHATSAPP_NUMBER = "+918930147788";


/** Elements that can hold focus, for the tab trap. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface LeadGenModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LeadGenModal({ isOpen, onClose }: LeadGenModalProps) {
  const [formData, setFormData] = useState({ name: "", company: "", goals: "" });
  const [showCal, setShowCal] = useState(false);
  const [mounted, setMounted] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLButtonElement>(null);

  // Ids are scoped: Header and MainUI each render one of these, and duplicate
  // `id="name"` in a document silently breaks every <label for>.
  const uid = useId().replace(/:/g, "");
  const titleId = `lead-title-${uid}`;
  const descId = `lead-desc-${uid}`;

  useEffect(() => {
    setMounted(true);
    (async function () {
      const cal = await getCalApi({});
      cal("ui", {
        styles: { branding: { brandColor: "#000000" } },
        hideEventTypeDetails: false,
        layout: "month_view",
      });
    })();
  }, []);

  /* --- Escape, the focus trap, focus restore, and the scroll lock. One effect,
         because they all share the same lifetime and the same listener. --- */
  useEffect(() => {
    if (!isOpen) return;
    const card = cardRef.current;
    // Captured, not read through the ref in cleanup: by teardown React may have
    // already detached the node, and killing tweens on `null` silently leaves a
    // half-finished opacity tween running against a dead target.
    const scrim = scrimRef.current;
    if (!card) return;

    // Captured before focus moves, so it can be handed back on close. Without
    // this, closing the dialog drops focus to <body> and a keyboard user
    // restarts from the top of the document.
    const returnTo = document.activeElement as HTMLElement | null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      // Re-queried per keypress rather than cached: the list changes as fields
      // become disabled or content appears.
      const nodes = Array.from(
        card.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((node) => node.offsetParent !== null);
      if (!nodes.length) return;

      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !card.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    // Scroll lock. `padding-right` compensates for the scrollbar the lock
    // removes — without it the whole page, including the fixed canvas, shifts
    // sideways the instant the dialog opens.
    const { overflow, paddingRight } = document.body.style;
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;

    // First field, not the close button: the visitor opened this to type.
    const firstField = card.querySelector<HTMLElement>("input, textarea");
    firstField?.focus();

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.fromTo(
      scrim,
      { opacity: 0 },
      { opacity: 1, duration: still ? 0.15 : 0.45, ease: "none" },
    );
    gsap.fromTo(
      card,
      still ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.985 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: still ? 0.2 : 0.6,
        ease: still ? "none" : EASE_OUT_EXPO,
      },
    );

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      gsap.killTweensOf([card, scrim]);
      returnTo?.focus?.();
    };
  }, [isOpen, onClose]);

  const handleChange = useCallback(
    (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      const { name, value } = event.target;
      setFormData((prev) => ({ ...prev, [name]: value }));
    },
    [],
  );

  const handleWhatsApp = useCallback(() => {
    // Fields are optional, so the message is assembled from whatever was
    // filled in. A half-empty template reading "I'm from ." looks broken and
    // costs the lead.
    const bits = ["Hi Cabin View — I'd like to discuss ad space."];
    if (formData.name) bits.push(`I'm ${formData.name}.`);
    if (formData.company) bits.push(`Company: ${formData.company}.`);
    if (formData.goals) bits.push(`Goals: ${formData.goals}`);
    const text = encodeURIComponent(bits.join(" "));
    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`,
      "_blank",
      "noopener,noreferrer",
    );
    onClose();
  }, [formData, onClose]);

  const handleScheduleCall = useCallback(() => {
    setShowCal(true);
  }, []);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-[90] flex items-center justify-center p-4">
      {/* Scrim. A real button so the click-to-dismiss is reachable by keyboard
          and announced, rather than a bare div with an onClick that assistive
          tech has no way to find. */}
      <button
        ref={scrimRef}
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        data-lenis-prevent="true"
        className="absolute inset-0 cursor-default bg-void/75 backdrop-blur-md"
      />

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-lenis-prevent="true"
        // `.glass` is legitimate here: fixed, and stationary once the entrance
        // has finished. `max-h` plus `overflow-y-auto` because a 3-field form
        // plus two buttons does not fit a 360px-tall landscape phone.
        className={`glass glass-edge relative max-h-[95dvh] w-full ${showCal ? 'max-w-4xl' : 'max-w-md'} overflow-y-auto rounded-[1.75rem] p-7 sm:p-9 transition-[max-width,height] duration-700 ease-out-expo`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 flex h-9 w-9 z-10 items-center justify-center rounded-full text-ink-3 transition-colors duration-500 ease-out-expo hover:bg-white/[0.06] hover:text-ink-1"
          aria-label="Close dialog"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>

        {showCal ? (
          <div className="flex flex-col min-h-[600px] h-[75vh] w-full mt-8">
            <button
              type="button"
              onClick={() => setShowCal(false)}
              className="mb-6 flex w-fit items-center gap-2 text-[0.9375rem] font-medium tracking-[-0.011em] text-ink-2 transition-colors duration-300 hover:text-ink-1"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              Back to form
            </button>
            <div className="flex-1 w-full relative">
              <Cal
                calLink="sangwaniya"
                style={{ width: "100%", height: "100%", position: "absolute", inset: 0 }}
                config={{ 
                  layout: "month_view",
                  name: formData.name,
                  notes: `CabinView Media - ${formData.company ? `Company: ${formData.company}. ` : ''}${formData.goals ? `Details: ${formData.goals}` : ''}`
                }}
              />
            </div>
          </div>
        ) : (
          <>
            <span className="t-eyebrow mb-5 block text-signal">Get started</span>

            <h3
              id={titleId}
              className="mb-3 pr-10 text-2xl font-medium tracking-[-0.03em] text-ink-1 sm:text-[1.75rem]"
            >
              Book a live demo
            </h3>
            <p id={descId} className="mb-8 text-[0.9375rem] leading-relaxed text-ink-2">
              Tell us about your brand and what you want to achieve. We will come
              back with available inventory and a route plan.
            </p>

            <div className="mb-9 flex flex-col gap-5">
              <Field
                id={`name-${uid}`}
                name="name"
                label="Name"
                placeholder="Sundar Pichai"
                value={formData.name}
                onChange={handleChange}
              />
              <Field
                id={`company-${uid}`}
                name="company"
                label="Company"
                placeholder="Gemini Google"
                value={formData.company}
                onChange={handleChange}
              />
              <Field
                id={`goals-${uid}`}
                name="goals"
                label="What are you looking to promote?"
                placeholder="App installs, brand awareness…"
                value={formData.goals}
                onChange={handleChange}
                multiline
              />
            </div>

            <div className="flex flex-col gap-3">
              {/* WhatsApp first: it is the path most buyers in this market actually
                  take. Styled as the quieter of the two all the same, so the page
                  still expresses a preference for a scheduled call. */}
              <button
                type="button"
                onClick={handleWhatsApp}
                className="flex w-full items-center justify-center gap-2.5 rounded-full bg-white/[0.045] py-3.5 text-[0.9375rem] font-medium tracking-[-0.011em] text-ink-1 shadow-[0_0_0_1px_rgba(37,211,102,0.22)_inset] transition-colors duration-500 ease-out-expo hover:bg-[rgba(37,211,102,0.09)] hover:shadow-[0_0_0_1px_rgba(37,211,102,0.42)_inset]"
              >
                Continue on WhatsApp
              </button>
              <button
                type="button"
                onClick={handleScheduleCall}
                className="w-full rounded-full bg-ink-1 py-3.5 text-[0.9375rem] font-medium tracking-[-0.011em] text-void shadow-[0_1px_0_0_rgba(255,255,255,0.5)_inset,0_18px_45px_-12px_rgba(255,179,64,0.28)] transition-colors duration-500 ease-out-expo hover:bg-white"
              >
                Schedule a call
              </button>
            </div>

            <p className="mt-6 text-center text-[0.75rem] text-ink-3">
              Opens in a new tab · No spam, ever
            </p>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------
   One field, so the three of them cannot drift apart.

   The focus treatment is a 1px inset ring rather than a border, because a
   border changes the box size and the field would shift 1px on focus.
   ------------------------------------------------------------ */

interface FieldProps {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
  multiline?: boolean;
}

function Field({
  id,
  name,
  label,
  placeholder,
  value,
  onChange,
  multiline = false,
}: FieldProps) {
  const shared =
    "w-full rounded-xl bg-void/50 px-4 py-3 text-[0.9375rem] text-ink-1 " +
    "placeholder:text-ink-4 shadow-[0_0_0_1px_rgba(255,255,255,0.08)_inset] " +
    "transition-shadow duration-500 ease-out-expo " +
    "focus:shadow-[0_0_0_1px_rgba(255,179,64,0.55)_inset] focus:outline-none";

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-[0.8125rem] font-medium tracking-[-0.005em] text-ink-2"
      >
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          name={name}
          rows={3}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`${shared} resize-none`}
        />
      ) : (
        <input
          id={id}
          name={name}
          type="text"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={shared}
        />
      )}
    </div>
  );
}
