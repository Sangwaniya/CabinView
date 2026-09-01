import Link from "next/link";
import MagneticButton, { ArrowUpRight } from "@/components/MagneticButton";
/* ============================================================
   Footer.

   NO BACKGROUND COLOUR. This used to be `bg-zinc-950`, which made it
   the one place on the page where the 3D layer was hard-cut out of the
   composition — the canvas is fixed, so the visitor scrolled the cabin
   shot up to a flat black band and the illusion ended there. It now
   uses a scrim, like every other section: the cabin stays faintly
   visible behind the credits, which is the point.

   `mt-auto` in a flex-column body is what pins it to the bottom on
   short pages (the legal pages, mostly) without `position: absolute`
   and without a min-height guess.

   z-20 rather than z-10 so it paints over the `.grain` overlay at z-1
   AND over the page column — the small type here is the most
   legibility-sensitive text on the site, and grain on 12px copy is
   noise in the literal sense.
   ============================================================ */

const LEGAL = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
] as const;

const linkClass =
  "text-ink-3 transition-colors duration-500 ease-out-expo hover:text-ink-1";

export default function Footer() {
  return (
    <footer className="relative z-20 mt-auto w-full min-h-[100vh] flex flex-col justify-end">
      <div className="relative w-full px-6 py-16 sm:px-8">
        {/* Scrim, not a fill. Vertical gradient so the section fades INTO the
            scene above it rather than starting with a visible horizontal seam. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-void/55 via-void/85 to-void"
        />
        {/* Hairline top edge, drawn as a gradient so it dissolves at both ends
            instead of terminating abruptly at the viewport edges. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.09] to-transparent"
        />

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
              {/* <a href="mailto:contact@cabinview.media" className={linkClass}>
                contact@cabinview.media
              </a> */}
            </nav>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-2 border-t border-white/[0.055] pt-7 text-[0.75rem] text-ink-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Server component — deliberately no `"use client"`, since nothing
              here needs the browser. That also settles the copyright year: it is
              evaluated once, server-side, and shipped as literal text. In a
              client component the same call would run twice, and a request that
              straddled midnight on 31 December would hydrate with a mismatch. */}
          <p>
            © {new Date().getFullYear()} Cabin View Media. All rights reserved.
          </p>
          {/* <p>
            Made with 🫶🏻 by{" "}
            <a
              href="https://sangwan.is-a.dev?r=cabinView"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-0.5 text-ink-1 transition-all duration-500 ease-out-expo hover:bg-white/10 px-1.5 py-0.5 rounded-md -ml-1.5"
            >
              Sangwan <ArrowUpRight />
            </a>
          </p> */}
        </div>
      </div>
      </div>
    </footer>
  );
}
