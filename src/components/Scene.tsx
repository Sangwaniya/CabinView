"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Preload, useProgress } from "@react-three/drei";
import { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { AutoRickshaw } from "./AutoRickshaw";
import { StreetNight } from "./StreetNight";
import GlassPanel3D from "./GlassPanel3D";
import { NIGHT_SKY, NIGHT_SKY_RGB } from "@/lib/night";
import { scroll } from "./scrollProgress";
import { intro, landIntro, parkIntro } from "./introProgress";
import {
  applyIdlePan,
  interiorAmount,
  introFov,
  makeShot,
  sampleIntro,
  type Shot,
} from "./introPath";

gsap.registerPlugin(ScrollTrigger);

/**
 * Seconds the intro flight takes, from the far/high establishing shot to the seat.
 *
 * Set against the measured path: 15.25 m of arc, which at this duration means a mean
 * 1.79 m/s and a peak of 3.62 m/s just past halfway. Shortening it pushes the peak
 * past ~4 m/s, where the descent starts to read as a fall rather than a fly-in.
 */
const INTRO_DURATION = 8.5;

/**
 * Duration used when the visitor asks for reduced motion.
 *
 * Deliberately not zero. Snapping straight to the seat was the previous behaviour and
 * it is what produced the "static photo of an auto, no movement" report — a visitor
 * with the OS setting on saw the parked interior frame and nothing else, ever, which
 * also means they never saw the vehicle the whole page is about. So the flight still
 * plays; what reduced motion removes is the part that actually triggers people: it is
 * quicker, and the oscillating idle head-turn at the end is dropped entirely.
 */
const REDUCED_DURATION = 4.2;

/**
 * Largest time step the flight will take in one frame, in seconds.
 *
 * rAF does not run in a hidden tab, so the first frame after the visitor comes back
 * carries the whole gap as its delta — a 30 s tab-out would advance `raw` by 3.5 and
 * teleport the camera into the seat. Clamping trades strict wall-clock accuracy for
 * the visitor actually getting to see the shot they came back for.
 */
const MAX_STEP = 1 / 15;

/**
 * Number of rendered frames to wait for after the assets resolve before calling
 * the scene loaded. Frame 1 is where three compiles anything Preload missed and
 * where MeshReflectorMaterial allocates and fills its render target — easily a
 * few hundred ms on a cold GPU. Lifting the overlay before that shows a stutter
 * on the very first move of the flight, which is the worst possible place for one.
 */
const WARMUP_FRAMES = 4;

/**
 * Last-resort release for the loading gate, in ms. If a texture 404s or the
 * loading manager wedges, Suspense never resolves and the overlay would sit there
 * forever. Showing a partly-built scene beats showing a spinner with no end.
 */
const LOAD_TIMEOUT = 15_000;

/**
 * Overlay fade, in ms. Long enough to read as a reveal, short enough that the
 * establishing shot still gets most of its hold — the flight's own 7% dwell is
 * ~0.6 s at this duration, so the two overlap almost exactly.
 */
const FADE_MS = 600;

/**
 * Drives the default camera along the on-load intro flight, and owns the flight's
 * clock.
 *
 * The path itself lives in introPath.ts; this handles the per-frame concerns:
 * advancing playback time, widening the lens on narrow viewports, and layering the
 * idle head-turn on once the camera has parked in the seat.
 *
 * Advancing the clock *here*, off R3F's own delta, is the point. The flight used to be
 * a GSAP tween writing to the same singleton, which meant the animation depended on a
 * second rAF loop staying in step with the one drawing the canvas — and when it did
 * not, the site rendered a perfectly good still frame forever. There is now one loop
 * and one invariant: if frames are being drawn, the camera is moving.
 *
 * Nothing here reads scroll. The flight is autoplay — see introProgress.ts.
 *
 * Everything comes off `state` inside useFrame rather than via useThree, since the
 * camera is mutated here and R3F's store shouldn't be treated as render-time
 * reactive state for that.
 */
function CameraRig() {
  const shot = useRef<Shot>(makeShot());
  const reduceMotion = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduceMotion.current = mq.matches;
    const onChange = () => {
      reduceMotion.current = mq.matches;
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useFrame((state, delta) => {
    const camera = state.camera as THREE.PerspectiveCamera;

    if (intro.playing) {
      const step = Math.min(delta, MAX_STEP) / Math.max(intro.duration, 0.01);
      intro.raw = Math.min(1, intro.raw + step);
      // Sets intro.finished and stops the clock. Idempotent, so calling it on the
      // exact frame raw saturates is enough — no separate "have I fired" flag.
      if (intro.raw >= 1) landIntro();
    }

    const s = sampleIntro(intro.raw, shot.current);

    // The pan only ramps in over the last 6% of playback. During the flight the
    // camera is already moving at up to 3.5 m/s, and a wobble on top of that reads
    // as a shaky operator rather than as a passenger looking around.
    if (!reduceMotion.current) {
      applyIdlePan(s, THREE.MathUtils.smoothstep(intro.raw, 0.94, 1), state.clock.elapsedTime);
    }

    camera.position.copy(s.pos);
    camera.lookAt(s.look);

    const fov = introFov(s, Math.max(state.size.width / state.size.height, 1e-6));
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Published for the vehicle's lamp bloom. Written here rather than lifted into
    // React state because it changes every frame and only the render loop reads it.
    intro.interior = interiorAmount(s);
  });

  return null;
}

/**
 * Signals that the scene is not just loaded but actually drawing.
 *
 * Mounted inside the Suspense boundary, so it cannot run until every suspended
 * asset has resolved; its sibling `<Preload all />` compiles shaders in a layout
 * effect, which React runs before R3F's loop gets to this callback. Counting a few
 * frames on top covers the first-frame allocations that compiling doesn't.
 */
function WarmUp({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  const fired = useRef(false);

  useFrame(() => {
    if (fired.current) return;
    frames.current += 1;
    if (frames.current < WARMUP_FRAMES) return;
    fired.current = true;
    onReady();
  });

  return null;
}

/**
 * Opaque gate over the whole viewport until the scene is genuinely ready.
 *
 * It shows the 110-byte blurred street as its backdrop, so the reveal is a focus
 * pull from the placeholder into the live render rather than a cut from black.
 *
 * Portalled to <body> rather than rendered in place. Layout wraps the page in a
 * `relative z-10` div and the header is `fixed z-50` inside it, so an overlay left
 * in the tree here would be trapped in that stacking context and the header would
 * float on top of it, half-loaded, over a black screen.
 *
 * Scroll is pinned while this is up. Without that, a visitor who spins the wheel
 * during load has the overlay lift somewhere in the middle of the page, and the
 * establishing shot plays behind copy written for a completely different beat.
 */
function Preloader({ done, onDismissed }: { done: boolean; onDismissed: () => void }) {
  const { progress, errors } = useProgress();
  const [gone, setGone] = useState(false);
  const dismissed = useRef(false);

  useEffect(() => {
    // Keyed on `done`, not on mount. This component never unmounts — once faded it
    // just returns null — so a mount-only effect's cleanup would never run and the
    // page would stay unscrollable for good.
    if (done) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [done]);

  useEffect(() => {
    // The ref, not the dep array, is what makes this fire once. `onDismissed` is a
    // fresh closure on every render and this component re-renders on every load
    // tick, so without the guard the scroll reset below would fight the visitor
    // for control of the page.
    if (!done || dismissed.current) return;
    dismissed.current = true;
    window.scrollTo(0, 0);
    onDismissed();
    // Matches the fade below; unmounting sooner cuts it off, later leaves a
    // transparent div costing a composite layer for nothing.
    const id = window.setTimeout(() => setGone(true), FADE_MS + 100);
    return () => window.clearTimeout(id);
  }, [done, onDismissed]);

  if (gone) return null;

  const pct = Math.min(100, Math.round(progress));

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center"
      style={{
        // The scene's own clear colour — see src/lib/night.ts. This overlay
        // crossfades out to reveal the canvas, so it has to be the canvas's
        // colour, not the UI palette's `--color-void`.
        backgroundColor: NIGHT_SKY,
        opacity: done ? 0 : 1,
        pointerEvents: done ? "none" : "auto",
        transition: `opacity ${FADE_MS}ms ease-out`,
      }}
      role="status"
      aria-live="polite"
      // Coarse on purpose. A label carrying the percentage would re-announce on
      // every load tick; this changes exactly once, so a screen reader says one
      // sentence at the start and one at the end.
      aria-label={done ? "Scene ready" : "Loading the 3D scene"}
    >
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
        {/* Wider tracking than `.t-eyebrow` on purpose — this is the only thing
            on screen for several seconds and it should read as a title card, not
            as a section label. The colour is the shared signal amber, so the
            first mark a visitor sees is the same one the header shows later. */}
        <span className="text-[0.7rem] font-medium uppercase tracking-[0.42em] text-signal">
          Cabin View Media
        </span>

        <div className="h-px w-56 overflow-hidden bg-white/10 sm:w-72">
          <div
            className="h-full bg-signal transition-[width] duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Assets hitting 100% is not the same as being ready to draw, so the
            label keeps telling the truth through the shader-compile pause instead
            of parking on "100%" and looking stuck. */}
        <span className="t-num text-[0.65rem] uppercase tracking-[0.28em] text-ink-3">
          {errors.length > 0
            ? "Some assets failed to load"
            : pct < 100
              ? `Loading ${pct}%`
              : "Preparing the shot"}
        </span>
      </div>
    </div>,
    document.body
  );
}

export default function Scene() {
  const [warm, setWarm] = useState(false);

  // Belt and braces: never let a wedged loader trap the page behind the overlay.
  useEffect(() => {
    const id = window.setTimeout(() => setWarm(true), LOAD_TIMEOUT);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    return () => {
      // Stop the clock when there is no render loop to advance it. This matters
      // rather than being hygiene: the flag lives on a module singleton that
      // survives unmount, so a hot reload would remount with `playing` still true
      // and the new CameraRig would start burning through the flight on its very
      // first frame — behind the preloader, which is up again because `warm` is
      // component state. The visitor would watch the overlay fade onto an already
      // finished shot.
      intro.playing = false;
    };
  }, []);

  /**
   * Start the flight — this is the whole "no scroll involved" part. It fires the
   * moment the scene is genuinely ready, which is why the preloader gate has to be
   * real: a flight that starts while textures are still decoding spends its first
   * second as a slideshow.
   *
   * No easing is applied to playback time. The easing lives inside sampleIntro,
   * applied to *arc length* rather than to time, so the camera accelerates smoothly
   * through space instead of through knot index.
   */
  const startIntro = () => {
    // Already flown, on an earlier mount. Show the destination rather than replaying.
    if (intro.finished) {
      parkIntro();
      return;
    }
    // Interrupted mid-flight by a hot reload — pick it up where it stopped.
    if (intro.started) {
      intro.playing = true;
      return;
    }

    intro.started = true;
    intro.raw = 0;
    intro.duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? REDUCED_DURATION
      : INTRO_DURATION;
    intro.playing = true;
  };

  // Keep publishing scroll progress even though nothing 3D reads it yet — MainUI's
  // section reveals are on ScrollTrigger, and the scroll phase of the camera is
  // still to be specified.
  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: document.documentElement,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        scroll.progress = self.progress;
        scroll.velocity = self.getVelocity() / 1000;
      },
    });
    // Sections mount after this effect on first paint; one refresh settles the
    // measured page height.
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      cancelAnimationFrame(id);
      st.kill();
    };
  }, []);

  return (
    <>
      <div className="fixed inset-0 z-0 pointer-events-none">
        <Canvas
          // Starts on the establishing shot — POS[0]/FOV[0] from introPath.ts —
          // so the first painted frame is already the frame the flight opens on.
          //
          // near is 0.02 on purpose: the flight ends 1.16 m from the display but
          // centimetres from the seat back, so the default 0.1 would clip the
          // cabin interior away. far is 120 to clear the 30 m backdrop cylinder
          // from 12.9 m out.
          camera={{ fov: 50, near: 0.02, far: 120, position: [2.6, 5.85, -11.2] }}
          dpr={[1, 1.75]}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            alpha: false,
            preserveDrawingBuffer: true,
          }}
          onCreated={({ gl, scene }) => {
            gl.shadowMap.enabled = true;
            gl.shadowMap.type = THREE.PCFShadowMap;
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.15;
            scene.matrixWorldAutoUpdate = true;
          }}
        >
          <Suspense fallback={null}>
            <StreetNight />
            <AutoRickshaw />

            {/* Subtle environment for glass reflections / specular highlights */}
            <Environment preset="night" />

            {/* ──────────────────────────────────────────────────────────────
                3D Glass Hero Card was removed for stability. 
                Falling back to premium CSS overlay in Hero.tsx.
                ────────────────────────────────────────────────────────── */}

            <Preload all />
            <WarmUp onReady={() => setWarm(true)} />
          </Suspense>
          <CameraRig />
        </Canvas>
      </div>

      <Preloader done={warm} onDismissed={startIntro} />
    </>
  );
}
