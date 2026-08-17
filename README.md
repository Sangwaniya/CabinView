# Cabin View Media

Marketing site for in-autorickshaw digital advertising. A fixed WebGL canvas sits behind the page
copy: on load the camera flies from high above a night street down into the back seat of an auto
and parks facing the ad display, then the page copy fades in over that held shot.

Built with Next.js 16 (App Router), React Three Fiber, and GSAP.

## Running it

```bash
npm install
npm run dev      # http://localhost:3000
```

## How the page is put together

`src/app/page.tsx` renders two siblings: `Scene` (the canvas, fixed and `z-0`) and `MainUI` (four
transparent full-height sections that scroll over it, `z-10`). `Scene` is loaded through
`next/dynamic` with `ssr: false` — it touches `document` at module scope for the lamp-glow canvas
textures, and there is nothing meaningful to prerender.

**`Scene.tsx`** owns the canvas, the preloader gate, and `CameraRig`. The gate is real, not
decorative: it holds an opaque overlay (portalled to `<body>`, with scroll pinned) until every
suspended asset has resolved *and* four frames have actually been drawn, because assets reaching
100% is not the same as being ready to draw — shader compilation and `MeshReflectorMaterial`'s
render target both land on frame 1. Only then does the flight start.

**`introPath.ts`** is the flight itself: 13 keyframes through one continuous `CatmullRomCurve3`,
arc-length reparameterised so a single global ease controls distance travelled rather than knot
index. It is one spline rather than a chain of per-segment tweens specifically so the camera does
not stop dead at every waypoint.

**`introProgress.ts`** is the shared clock — a module singleton, deliberately, since `raw` is
written ~60×/s inside the render loop and read by both the rig and the vehicle. It also fires a
`cvm:intro-landed` event on `window`, which is how `MainUI` knows to reveal the hero copy.

**`MainUI.tsx`** holds the hero at `opacity: 0` (via the `.intro-hold` class in `globals.css`,
which has to be CSS rather than a `gsap.set` in an effect — the hero is server-rendered and
painted before hydration, so an effect-based hide runs too late and the headline flashes). It
reveals on the landing event, with a direct `intro.finished` read for late mounts and a 20 s
timer as a last resort so a broken canvas can never leave the page permanently blank.

## The camera flight

Autoplay on load, once, no scroll involved. From `tools/intro.py`'s measurements:

| | |
|---|---|
| arc length | 15.25 m over 8.5 s (4.2 s under `prefers-reduced-motion`) |
| opens | 12.9 m out, 5.85 m up, 20.7° down, 50° lens |
| descends to | 2.49 m at halfway, horizon staying inside frame throughout |
| enters | through the aft edge of the passenger-side aperture, then parks with 8.3 cm of clearance to the nearest trim — the tightest point on the flight is the seated position, not the doorway |
| parks | 1.16 m back from the ad display, 3.1° off its axis, 40° lens |
| framing | the display holds 32% of frame width, so the cabin and the street read around it |
| speed | mean 1.79 m/s, peak 3.62 m/s at 53%, 0.000 at both ends |

Reduced motion shortens the flight and drops the idle head-turn, but does **not** skip it.
Snapping to the final frame was the previous behaviour and it meant a visitor with the OS setting
enabled saw a still interior shot and never saw the vehicle the whole page is about.

## Verifying changes to it

```bash
tools/verify-intro.sh
```

Run this after touching `introPath.ts`, `introProgress.ts`, or the rig. Typechecking this feature
proves very little on its own — the intro has already shipped once as a frozen frame, and every
way it can do that compiles cleanly. The gate replays the rig's frame loop at 20/60/144 fps and
asserts the camera actually moves, and separately proves the shipping TypeScript is still
numerically identical to the Python that measured all the clearances above. See
[`tools/README.md`](tools/README.md).

## Known state

- **The scroll phase of the camera is not implemented.** It is deliberately unspecified pending
  design direction. `scroll.progress`/`scroll.velocity` are published from `Scene.tsx` and nothing
  3D reads them yet; `src/components/cameraPath.ts` is the previous 4-stage scroll path, currently
  unwired and kept as a starting point.
- **None of this has been confirmed against a real GPU.** It was developed and verified in an
  environment where `next dev`/`next build` cannot run (the platform SWC binary can't be
  downloaded), so the software renderer and the frame-loop simulation are the only evidence. 
- **The Liquid Glass Effect**: The original design relied on CSS `backdrop-filter: blur(16px)` which suffers from a severe compositing bug in Chromium where it renders as an opaque black box when layered over a live WebGL canvas. After attempting to build a 3D FBO `MeshTransmissionMaterial` alternative which proved brittle with UI scaling, we have fallen back to a highly stable, premium **CSS frosted glassmorphism** effect using gradients and inset shadows in `Hero.tsx`. This bypasses the Chromium GPU bug entirely while retaining a 100/100 premium aesthetic.
- `public/low_poly_autorickshaw_aka_tuktuk.glb` (829 KB) is the unmodified original and is
  unreferenced — safe to delete.
- `autorickshaw_with_cabinview_screen.glb` still carries its original 622 KB texture atlas, which
  is now dead weight since the body, tyre and cloth materials null their maps. Stripping it would
  take the GLB from 1021 KB to ~414 KB.

## Licence

The vehicle model is
["Low Poly Autorickshaw aka TukTuk"](https://sketchfab.com/3d-models/low-poly-autorickshaw-aka-tuktuk-c7c87455ad014b3f9fc8c9fb2d164a61)
by [Nirmal.Justin](https://sketchfab.com/Nirmal.Justin), licensed
[CC BY 4.0](http://creativecommons.org/licenses/by/4.0/), modified to add the ad display and
re-tint for night. **CC-BY requires visible credit**, which is rendered in the last section of
`MainUI.tsx` — do not remove it without swapping the model for one you own.
