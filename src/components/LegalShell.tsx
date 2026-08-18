import Link from "next/link";

/* ============================================================
   Shared chrome for /privacy and /terms.

   Both pages were `bg-zinc-950` with a `text-zinc-400` prose ramp and
   `font-bold` headings — the palette and the weights the rest of the
   site was moved off. They are also the two pages a prospective
   advertiser's legal team will actually read closely, so looking
   unfinished here costs real money.

   No canvas on these routes, so there is no 3D layer to protect and no
   scrim to negotiate: <html> is `--color-void`, and this just sits on
   it. One faint amber wash at the top carries the brand across without
   pretending the render is there.

   THE PAGES PASS PLAIN HTML AS CHILDREN
   Styling is applied from here with descendant selectors rather than a
   class on every element, so the page files stay pure content. Legal
   copy gets edited by people who should not have to know what
   `tracking-[-0.02em]` means, and every heading staying consistent is
   the whole reason this file exists.
   ============================================================ */

interface LegalShellProps {
  title: string;
  /** Human-readable, e.g. "August 2026". Rendered verbatim — never a
   *  computed date, or the page would claim to be revised on every
   *  deploy without a word of it having changed. */
  updated: string;
  children: React.ReactNode;
}

/** Prose treatment for the passed-in HTML. `>` where the tag is only ever a
 *  direct child, unscoped where it can nest (links inside list items). */
const PROSE = [
  "text-[0.9375rem] leading-[1.75] text-ink-2",
  "[&>*+*]:mt-5",
  "[&>h2]:mt-11 [&>h2]:mb-3 [&>h2]:text-[1.0625rem] [&>h2]:font-medium",
  "[&>h2]:tracking-[-0.02em] [&>h2]:text-ink-1",
  "[&>ul]:list-disc [&>ul]:space-y-2 [&>ul]:pl-5 [&>ul]:marker:text-ink-4",
  "[&_strong]:font-medium [&_strong]:text-ink-1",
  "[&_a]:text-signal [&_a]:underline [&_a]:decoration-signal/30",
  "[&_a]:underline-offset-4 [&_a]:transition-colors",
  "[&_a:hover]:decoration-signal",
].join(" ");

export default function LegalShell({
  title,
  updated,
  children,
}: LegalShellProps) {
  return (
    <main className="relative w-full px-6 pb-24 pt-32 sm:px-8 sm:pt-40">
      {/* Brand wash. Sits behind the column and fades to nothing well above
          the fold, so the reading area itself is flat void. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[32rem] bg-[radial-gradient(80%_100%_at_50%_0%,rgba(255,179,64,0.07)_0%,transparent_70%)]"
      />

      <div className="relative mx-auto max-w-2xl">
        <Link
          href="/"
          className="t-eyebrow inline-flex items-center gap-2 text-ink-3 transition-colors duration-500 ease-out-expo hover:text-ink-1"
        >
          <span aria-hidden="true">←</span> Back to home
        </Link>

        <h1 className="mt-7 text-[2.25rem] font-medium leading-[1.05] tracking-[-0.035em] text-ink-1 sm:text-5xl">
          {title}
        </h1>
        <p className="mt-4 text-[0.8125rem] text-ink-3">
          Last updated {updated}
        </p>

        {/* `.plate`, not `.glass`: there is nothing behind these routes worth
            sampling, and backdrop-filter over a flat fill is pure cost. */}
        <div className="plate glass-edge mt-12 rounded-[1.5rem] p-7 sm:mt-14 sm:rounded-[1.75rem] sm:p-10">
          <div className={PROSE}>{children}</div>
        </div>

        <p className="mt-10 text-center text-[0.8125rem] text-ink-3">
          Questions about this page?{" "}
          <a
            href="mailto:contact@cabinview.media"
            className="text-ink-1 underline decoration-white/20 underline-offset-4 transition-colors duration-500 ease-out-expo hover:decoration-white/60"
          >
            contact@cabinview.media
          </a>
        </p>
      </div>
    </main>
  );
}
