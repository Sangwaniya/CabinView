import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

import SmoothScrolling from "@/components/SmoothScrolling";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { NIGHT_SKY } from "@/lib/night";

/* ============================================================
   Root layout.

   <body> CARRIES NO BACKGROUND
   It used to say `bg-zinc-950`. That is not where a page fill belongs
   on this site: the page-level colour is on <html> in globals.css, so
   it covers the scrollbar gutter and the overscroll region too, and so
   there is exactly one of it. `bg-transparent` here is a statement of
   intent as much as a rule — the sections above the canvas each earn
   their own legibility with `.scrim-radial` or the `.plate` / `.liquid`
   materials, and a fill on any of THOSE does hide the render.

   `.grain` is on <body> rather than on a section because its ::after is
   `position: fixed` — one element, painted once, never scrolling, so it
   cannot trigger a repaint per frame.
   ============================================================ */

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://cabinview.media"),
  title: {
    default: "Cabin View Media — Unskippable DOOH advertising",
    template: "%s · Cabin View Media",
  },
  description:
    "Hyper-conversion screens inside auto-rickshaws and cabs. Twenty minutes of undivided passenger attention, city-wide. Rent premium ad space by the hour, day, or month.",
  keywords: [
    "DOOH advertising",
    "digital out of home",
    "in-cab advertising",
    "auto rickshaw advertising",
    "taxi screen advertising",
    "captive audience advertising",
  ],
  openGraph: {
    type: "website",
    url: "https://cabinview.media",
    siteName: "Cabin View Media",
    title: "Cabin View Media — Unskippable DOOH advertising",
    description:
      "Hyper-conversion screens inside auto-rickshaws and cabs. Twenty minutes of undivided passenger attention, city-wide.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cabin View Media — Unskippable DOOH advertising",
    description:
      "Hyper-conversion screens inside auto-rickshaws and cabs. Twenty minutes of undivided passenger attention, city-wide.",
  },
  alternates: {
    canonical: "https://cabinview.media",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  // The scene's clear colour, so the mobile browser chrome is the same value
  // as the render it sits directly against — including during the preloader,
  // which paints this colour before anything has loaded. See src/lib/night.ts.
  themeColor: NIGHT_SKY,
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  // The 3D layer is a fixed backdrop, so pinch-zoom does not disturb it —
  // and capping zoom at 1 would be a straightforward accessibility failure.
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} font-sans antialiased`}
      // Inline, because this value belongs to the 3D scene and CSS cannot
      // import a TypeScript constant. It is only ever visible where the canvas
      // is not — the scrollbar gutter, the overscroll region, and the routes
      // with no canvas — so matching the render exactly is the whole job. The
      // rest of the root rule lives in globals.css.
      style={{ background: NIGHT_SKY }}
    >
      <head>
        {/* The hero copy is hidden by .intro-hold and revealed by JS when the
            camera flight lands. With scripting off there is no flight and no
            reveal, so the headline would stay invisible forever — this puts it
            back. Inline rather than in globals.css because it has to win over
            the class, and a <noscript><style> is the only way to scope a rule
            to "scripting is off". */}
        <noscript>
          <style>
            {".intro-hold{opacity:1;visibility:visible;pointer-events:auto}"}
          </style>
        </noscript>
      </head>
      {/* No background, and `min-h-dvh` rather than `min-h-screen`: on mobile
          `100vh` is the tall viewport, so a full-height body leaves a strip of
          scroll under the fold that exists only because the URL bar is
          collapsible. */}
      <body className="grain flex min-h-dvh flex-col bg-transparent text-ink-1">
        {/* The SVG filter for the liquid glass effect, globally available via url(#liquid-glass-filter) */}
        <svg className="pointer-events-none fixed inset-0 size-0" style={{ position: 'absolute', width: 0, height: 0 }}>
          <defs>
            <filter id="liquid-glass-filter">
              <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="35" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            
            {/* A more subtle distortion filter for text to maintain legibility */}
            <filter id="liquid-glass-text-filter">
              <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="8" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            
            {/* Clean blur filter for glass cards, bypassing Chromium's backdrop-filter bug over WebGL */}
            <filter id="smooth-glass-filter">
              <feGaussianBlur stdDeviation="12" />
            </filter>
          </defs>
        </svg>
        <SmoothScrolling>
          <Header />
          {/* z-10 puts the page above the fixed canvas (z-0) and below the
              header (z-50). `flex-1` is what pushes the footer to the bottom on
              short pages. */}
          <div className="relative z-10 flex flex-1 flex-col">{children}</div>
          <Footer />
        </SmoothScrolling>
      </body>
    </html>
  );
}
