"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { subscribeHeroGate, heroGateIsOpen, heroGateIsShut } from "./introProgress";

gsap.registerPlugin(ScrollTrigger);

/**
 * Lenis smooth scroll, driven by GSAP's ticker rather than its own rAF loop.
 *
 * This matters: the camera rig reads a value ScrollTrigger writes. If Lenis ran
 * on a separate loop, ScrollTrigger would sample a scroll position that Lenis
 * had already moved past, and the 3D camera would trail the HTML sections by a
 * frame or two — visible as the copy sliding before the camera starts moving.
 */
export default function SmoothScrolling({ children }: { children: React.ReactNode }) {
  const loaded = useSyncExternalStore(subscribeHeroGate, heroGateIsOpen, heroGateIsShut);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    // Respect the OS setting — a scroll-hijacked flight path is exactly the kind
    // of motion that triggers vestibular discomfort.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.5,
      smoothWheel: true,
      syncTouch: false,
    });
    lenisRef.current = lenis;
    (window as any).lenis = lenis;

    lenis.on("scroll", ScrollTrigger.update);

    const raf = (time: number) => lenis.raf(time * 1000); // gsap ticker is in seconds
    gsap.ticker.add(raf);
    // Smooth frame drops without stalling or dropping frames
    gsap.ticker.lagSmoothing(500, 33);

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!loaded) {
      document.body.style.overflow = "hidden";
      lenisRef.current?.stop();
    } else {
      document.body.style.overflow = "";
      lenisRef.current?.start();
    }
  }, [loaded]);

  return <>{children}</>;
}
