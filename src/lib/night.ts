/* ============================================================
   The night palette's load-bearing colours.

   These live in a plain module — not in globals.css — because three.js
   needs them at module scope and cannot read a CSS custom property, and
   because `viewport.themeColor` in the root layout needs the same value
   on the server, where importing anything that touches three.js would
   drag the whole renderer into the server bundle.

   WHY THESE ARE THE SCENE'S VALUES AND NOT `--color-void`
   Four things paint this colour and three of them are imitating the
   fourth: the WebGL clear colour is the original, and the fog, the
   preloader that crossfades out to reveal it, and the mobile browser
   chrome sitting directly against it all have to match. `--color-void`
   (#050505) is the *UI* palette's black — scrims, plates, the page fill
   on canvas-less routes. The sky is a few units bluer, which is what
   keeps the night from reading as a dead grey.

   The differences here are small enough to be invisible side by side.
   That is exactly why they belong in one file: four hand-copied hex
   values drift, and when they drift it shows at the crossfade, which is
   the most closely watched moment on the page.
   ============================================================ */

/** Scene clear colour, the scene fog, the preloader fill, and
 *  `viewport.themeColor`.
 *
 *  Background and fog are deliberately the SAME value: the backdrop
 *  cylinder is only 30 m across, and any difference between the two puts
 *  a visible horizon line where the cylinder's top edge ends. */
export const NIGHT_SKY = "#070a12";

/** `NIGHT_SKY` as an `rgb()` triplet, for gradients that need an alpha. */
export const NIGHT_SKY_RGB = "7, 10, 18";

/** Fill behind the Lightformers inside `<Environment>`.
 *
 *  NOT a visible colour — this one is baked into the environment map, so
 *  it is a lighting input that shows up in the bodywork's reflections.
 *  Darker and slightly bluer than the sky so unlit facets fall off to
 *  something cooler than the fog they sit in. */
export const NIGHT_ENV = "#05070c";
