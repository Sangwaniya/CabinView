"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { landIntro, openHeroGate, intro } from "@/components/introProgress";
import { scroll } from "@/components/scrollProgress";
import { NIGHT_SKY, NIGHT_SKY_RGB } from "@/lib/night";

const FRAME_CACHE_VERSION = "1.0";
const CACHE_EXPIRY_DAYS = 90; // 3 months cache validity
const INTRO_FRAME_COUNT = 136;
const SCROLL_FRAME_COUNT = 135;
const TOTAL_FRAMES = INTRO_FRAME_COUNT + SCROLL_FRAME_COUNT;
const FADE_MS = 600;

// Path formatters with version pinning for HTTP/CDN edge caching
const introFramePath = (index: number) =>
  `/intro_frames/frame_${index.toString().padStart(4, "0")}.webp?v=${FRAME_CACHE_VERSION}`;

const scrollFramePath = (index: number) =>
  `/scroll_frames/frame_${index.toString().padStart(4, "0")}.webp?v=${FRAME_CACHE_VERSION}`;

// Module-level global in-memory cache (persists across Next.js client navigations & re-renders)
interface GlobalFrameCache {
  version: string;
  introImages: HTMLImageElement[];
  scrollImages: HTMLImageElement[];
  isReady: boolean;
}

const globalFrameCache: GlobalFrameCache = {
  version: FRAME_CACHE_VERSION,
  introImages: [],
  scrollImages: [],
  isReady: false,
};

// Check if cached metadata in localStorage is still valid (within 3 months)
function isLocalCacheValid(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem("cvm_frame_cache_meta");
    if (!raw) return false;
    const { version, expiresAt } = JSON.parse(raw);
    if (version === FRAME_CACHE_VERSION && Date.now() < expiresAt) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

// Persist 3-month cache timestamp
function recordCacheMeta() {
  if (typeof window === "undefined") return;
  try {
    const expiresAt = Date.now() + CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
    localStorage.setItem(
      "cvm_frame_cache_meta",
      JSON.stringify({ version: FRAME_CACHE_VERSION, expiresAt })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export default function CanvasFrames() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // If already cached in memory, initialize as ready for 0ms load
  const isPrecached = globalFrameCache.isReady && globalFrameCache.version === FRAME_CACHE_VERSION;
  
  const [loadPct, setLoadPct] = useState(isPrecached ? 100 : 0);
  const [isLoaded, setIsLoaded] = useState(isPrecached);
  const [preloaderGone, setPreloaderGone] = useState(isPrecached);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    let isDisposed = false;
    let animFrameId: number;
    let introTween: gsap.core.Tween | null = null;

    let introImages = globalFrameCache.introImages;
    let scrollImages = globalFrameCache.scrollImages;
    let loadedCount = 0;

    const state = {
      phase: "intro" as "intro" | "scroll",
      introFrame: 0,
      scrollCurrent: 0,
      scrollTarget: 0,
    };

    // Fast, crisp canvas draw
    function drawImage(img: HTMLImageElement | undefined) {
      if (!img || !img.complete || img.naturalWidth === 0) return;

      const cw = canvas!.width;
      const ch = canvas!.height;
      const cr = cw / ch;
      const ir = img.width / img.height;

      let dw = cw;
      let dh = ch;
      let ox = 0;
      let oy = 0;

      if (ir > cr) {
        dw = ch * ir;
        ox = (cw - dw) / 2;
      } else {
        dh = cw / ir;
        oy = (ch - dh) / 2;
      }

      context!.clearRect(0, 0, cw, ch);
      context!.drawImage(img, ox, oy, dw, dh);
    }

    function render() {
      if (state.phase === "intro") {
        const idx = Math.min(Math.max(Math.round(state.introFrame), 0), INTRO_FRAME_COUNT - 1);
        drawImage(introImages[idx]);
      } else {
        const idx = Math.min(Math.max(Math.round(state.scrollCurrent), 0), SCROLL_FRAME_COUNT - 1);
        drawImage(scrollImages[idx]);
      }
    }

    // Step 1: Preload images with real progress tracking & 3-month caching
    const startPreloading = () => {
      // If already in RAM, skip preloading
      if (globalFrameCache.isReady && globalFrameCache.introImages.length >= INTRO_FRAME_COUNT) {
        introImages = globalFrameCache.introImages;
        scrollImages = globalFrameCache.scrollImages;
        drawImage(introImages[0]);
        startExperience();
        return;
      }

      const tempIntro: HTMLImageElement[] = [];
      const tempScroll: HTMLImageElement[] = [];

      // 1. Load frame 1 of intro immediately to display underneath
      const firstImg = new Image();
      firstImg.src = introFramePath(1);
      firstImg.onload = () => {
        if (!isDisposed) {
          loadedCount++;
          drawImage(firstImg);
        }
      };
      tempIntro[0] = firstImg;

      const onImageLoad = () => {
        if (isDisposed) return;
        loadedCount++;
        const pct = Math.min(100, Math.round((loadedCount / TOTAL_FRAMES) * 100));
        setLoadPct(pct);

        // Once frames are ready, commit to global cache and start experience
        if (loadedCount >= TOTAL_FRAMES - 5) {
          globalFrameCache.introImages = tempIntro;
          globalFrameCache.scrollImages = tempScroll;
          globalFrameCache.isReady = true;
          globalFrameCache.version = FRAME_CACHE_VERSION;
          recordCacheMeta();

          introImages = tempIntro;
          scrollImages = tempScroll;

          setTimeout(() => {
            if (!isDisposed) {
              setIsLoaded(true);
              setTimeout(() => {
                if (!isDisposed) setPreloaderGone(true);
              }, FADE_MS + 100);
              startExperience();
            }
          }, 200);
        }
      };

      // Load remaining intro frames
      for (let i = 1; i < INTRO_FRAME_COUNT; i++) {
        const img = new Image();
        img.src = introFramePath(i + 1);
        img.onload = onImageLoad;
        img.onerror = onImageLoad;
        tempIntro[i] = img;
      }

      // Load scroll frames
      for (let i = 0; i < SCROLL_FRAME_COUNT; i++) {
        const img = new Image();
        img.src = scrollFramePath(i + 1);
        img.onload = onImageLoad;
        img.onerror = onImageLoad;
        tempScroll[i] = img;
      }
    };

    startPreloading();

    // Step 2: Smooth Experience Driver
    const startExperience = () => {
      window.scrollTo(0, 0);

      // Lock scroll while intro is playing
      document.body.style.overflow = "hidden";
      state.phase = "intro";

      // 6.7 seconds cinematic intro flight (exact native video speed @ 20fps)
      introTween = gsap.to(state, {
        introFrame: INTRO_FRAME_COUNT - 1,
        duration: 6.7,
        ease: "sine.inOut",
        onUpdate: render,
        onComplete: () => {
          if (isDisposed) return;

          // Transition to scroll phase
          state.phase = "scroll";
          state.scrollCurrent = 0;
          state.scrollTarget = 0;
          render();

          // Unlock scroll and inform Hero/UI components
          document.body.style.overflow = "";
          intro.finished = true;
          landIntro();
          openHeroGate();

          startScrollLoop();
        },
      });
    };

    // Step 3: Apple-Grade 60/120fps Scroll Loop
    const startScrollLoop = () => {
      const loop = () => {
        if (isDisposed) return;

        if (state.phase === "scroll") {
          const p = Math.min(Math.max(scroll.progress, 0), 1);
          state.scrollTarget = p * (SCROLL_FRAME_COUNT - 1);

          // Silky smooth subframe interpolation
          state.scrollCurrent += (state.scrollTarget - state.scrollCurrent) * 0.12;

          render();
        }

        animFrameId = requestAnimationFrame(loop);
      };
      animFrameId = requestAnimationFrame(loop);
    };

    // Responsive Canvas Resize
    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      render();
    };

    window.addEventListener("resize", handleResize);
    handleResize();

    return () => {
      isDisposed = true;
      window.removeEventListener("resize", handleResize);
      if (introTween) introTween.kill();
      if (animFrameId) cancelAnimationFrame(animFrameId);
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <>
      {/* Background Unified Canvas */}
      <div className="fixed inset-0 z-0 pointer-events-none bg-[#070a12] overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block w-full h-full object-cover"
        />
        {/* Subtle cinematic contrast gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 pointer-events-none" />
      </div>

      {/* Brand Preloader Overlay */}
      {!preloaderGone && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center pointer-events-auto select-none"
          style={{
            backgroundColor: NIGHT_SKY,
            opacity: isLoaded ? 0 : 1,
            pointerEvents: isLoaded ? "none" : "auto",
            transition: `opacity ${FADE_MS}ms cubic-bezier(0.16, 1, 0.3, 1)`,
          }}
          role="status"
          aria-live="polite"
          aria-label={isLoaded ? "Scene ready" : "Loading animation frames"}
        >
          {/* Subtle blurred backdrop */}
          <div
            aria-hidden
            className="absolute inset-0 bg-cover bg-center opacity-25 blur-sm"
            style={{ backgroundImage: "url(/street_night_blur.webp)" }}
          />
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 70% 55% at 50% 50%, rgba(${NIGHT_SKY_RGB},0.55) 0%, rgba(${NIGHT_SKY_RGB},0.95) 70%)`,
            }}
          />

          <div aria-hidden className="relative flex flex-col items-center gap-6 px-8">
            <span className="text-[0.7rem] font-medium uppercase tracking-[0.42em] text-signal">
              Cabin View Media
            </span>

            {/* Glowing progress bar */}
            <div className="h-px w-56 overflow-hidden bg-white/10 sm:w-72 rounded-full">
              <div
                className="h-full bg-signal transition-[width] duration-200 ease-out shadow-[0_0_8px_rgba(255,182,94,0.8)]"
                style={{ width: `${loadPct}%` }}
              />
            </div>

            <span className="t-num text-[0.65rem] uppercase tracking-[0.28em] text-ink-3">
              {loadPct < 100 ? `Loading Experience ${loadPct}%` : "Preparing the shot"}
            </span>
          </div>
        </div>
      )}
    </>
  );
}
