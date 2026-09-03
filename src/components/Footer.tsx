import Link from "next/link";
import MagneticButton, { ArrowUpRight } from "@/components/MagneticButton";
import StarsBackground from "@/components/StarsBackground";

/* ============================================================
   Footer.
   ============================================================ */

const LEGAL = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
] as const;

const linkClass =
  "text-ink-3 transition-colors duration-500 ease-out-expo hover:text-ink-1";

export default function Footer() {
  return (
    <footer className="relative z-20 mt-auto w-full flex flex-col justify-end overflow-hidden">
      {/* Shared Background matching 'Own the inventory': void tint + radial scrim + starfield */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-void/[0.86]" />
        <div className="scrim-radial absolute inset-0" />
        <StarsBackground />
      </div>

      {/* Hairline top edge, drawn as a gradient so it dissolves at both ends */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.09] to-transparent z-10"
      />

      <div className="relative z-10 w-full px-6 pt-20 pb-16 sm:px-8 sm:pt-24 sm:pb-20">

        <div className="relative mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-12 md:flex-row md:items-start md:gap-16">
          <div className="max-w-sm">
            <div className="flex items-baseline gap-1.5 text-[0.9375rem] tracking-[-0.02em]">
              <span className="font-medium text-ink-1">Cabin View</span>
              <span className="text-ink-3">Media</span>
            </div>
            <p className="mt-3 text-[0.8125rem] leading-relaxed text-ink-3">
              Hyper-conversion screens inside auto-rickshaws and cabs. Twenty
              minutes of undivided passenger attention, city-wide.
            </p>
            <div className="mt-4 flex items-center gap-2 text-[0.75rem] text-signal font-medium">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
              </span>
              cabinview.media · Official Network
            </div>
          </div>

          <div className="flex flex-col gap-10 text-[0.8125rem] sm:flex-row sm:gap-16">
            <nav aria-label="Legal" className="flex flex-col gap-3">
              <h4 className="t-eyebrow mb-1 text-ink-2">Legal</h4>
              {LEGAL.map((item) => (
                <Link key={item.href} href={item.href} className={linkClass}>
                  {item.label}
                </Link>
              ))}
            </nav>

            <nav aria-label="Company" className="flex flex-col gap-3">
              <h4 className="t-eyebrow mb-1 text-ink-2">Company</h4>
              <Link href="/" className={linkClass}>
                Home
              </Link>
              <a href="#book" className={linkClass}>
                Book ad space
              </a>
              <a href="mailto:contact@cabinview.media" className={linkClass}>
                contact@cabinview.media
              </a>
            </nav>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-2 border-t border-white/[0.055] pt-7 text-[0.75rem] text-ink-4 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Cabin View Media (cabinview.media). All rights reserved.
          </p>
          <a
            href="mailto:contact@cabinview.media"
            className="text-ink-3 hover:text-ink-1 transition-colors duration-300"
          >
            contact@cabinview.media
          </a>
        </div>
      </div>
      </div>
    </footer>
  );
}
