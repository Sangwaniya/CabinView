"use client";

import * as THREE from "three";
import React, { useEffect, useMemo } from "react";
import { Environment, Lightformer, MeshReflectorMaterial, useTexture } from "@react-three/drei";

import { NIGHT_ENV, NIGHT_SKY } from "@/lib/night";

/**
 * Blurred night street the auto sits in.
 *
 * There is deliberately no street GLB here. The camera's whole job is to end up
 * inside the cabin, so the surroundings only ever read as distant, out-of-focus
 * context — a 62 KB pre-blurred WebP on a backdrop cylinder plus a handful of
 * procedural lamp posts gives the same shot for a fraction of the payload and
 * none of the draw calls a city block of geometry would cost.
 *
 * public/street_night.webp is already graded to night and depth-blurred, so the
 * GPU does no work to sell the focus falloff.
 */

const GROUND_Y = -0.019; // wheels touch here, measured off the GLB

/** Backdrop cylinder. u=0 sits at +Z, so the road's vanishing point lands dead ahead. */
const BACKDROP = {
  radius: 30,
  height: 18,
  /** Chosen so the image horizon lands at ~1.4 m — roughly the camera's eye height. */
  centerY: 2.275,
  /** One copy of the photo spans 90° of arc. Mirrored, so the wrap has no hard seam. */
  repeatX: 4,
  /** Image column 955/1919 is the vanishing point; park it at +Z. */
  offsetX: 0.4976,
};

/* Scene clear colour AND fog, shared with the preloader and the browser
   theme colour — see src/lib/night.ts. */
const FOG_COLOR = NIGHT_SKY;

/** Lamp posts down both kerbs. The street runs along Z, same as the vehicle's axis.
 *
 * The first two deliberately bracket the vehicle at close range — they're what
 * actually models the bodywork, and they carry the only two real pointLights.
 * With the nearest live lamp 6.5 m up the road the auto rendered as a silhouette.
 *
 * The third, at (3.25, −5.2), is there for the intro's descent. The camera comes down
 * past it at roughly 40% through the flight — 53 cm at closest approach, the tightest
 * the path gets to any lamp — so it sweeps through frame as a foreground element and
 * gives the descent something to parallax against. Without it the middle of the
 * flight is 4 m of featureless road.
 *
 * (An earlier note here claimed it was fixing a black lower third in the establishing
 * frame. That measurement came from tools/compose.py before its ground plane was
 * tessellated; the untessellated 150 m quad was being rejected by the rasteriser's
 * near-plane test in every high shot, so the "missing" tarmac was missing from the
 * verifier, not from the scene.)
 */
const LAMPS: { x: number; z: number; live: boolean }[] = [
  { x: -3.25, z: 1.2, live: true },
  { x: 3.25, z: -1.6, live: true },
  { x: 3.25, z: -5.2, live: true },
  { x: -3.25, z: 9.5, live: true },
  { x: 3.25, z: 12.5, live: true },
  { x: -3.25, z: -8.5, live: true },
  { x: 3.25, z: -15.0, live: false },
  { x: -3.25, z: -22.0, live: false },
  { x: 3.25, z: 24.0, live: false },
];

const LAMP_HEIGHT = 4.4;
const LAMP_ARM = 0.85;
const LAMP_COLOR = "#ffb65e";

function useGlowTexture() {
  const tex = useMemo(() => {
    const s = 128;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0.0, "rgba(255,255,255,1)");
    g.addColorStop(0.15, "rgba(255,255,255,0.7)");
    g.addColorStop(0.4, "rgba(255,255,255,0.22)");
    g.addColorStop(0.7, "rgba(255,255,255,0.05)");
    g.addColorStop(1.0, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Flat additive disc on the tarmac — a pool of lamplight without spending a real light. */
function LightPool({
  position,
  radius,
  opacity,
  color,
  texture,
}: {
  position: [number, number, number];
  radius: number;
  opacity: number;
  color: string;
  texture: THREE.Texture;
}) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[radius * 2, radius * 2]} />
      <meshBasicMaterial
        map={texture}
        color={color}
        opacity={opacity}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
        fog={false}
      />
    </mesh>
  );
}

function StreetLamp({
  x,
  z,
  live,
  texture,
}: {
  x: number;
  z: number;
  live: boolean;
  texture: THREE.Texture;
}) {
  const inward = x > 0 ? -1 : 1; // arm reaches over the road
  const headX = x + inward * LAMP_ARM;

  return (
    <group>
      {/* pole */}
      <mesh position={[x, GROUND_Y + LAMP_HEIGHT / 2, z]} castShadow={false}>
        <cylinderGeometry args={[0.055, 0.08, LAMP_HEIGHT, 8]} />
        <meshStandardMaterial color="#14161c" roughness={0.75} metalness={0.5} />
      </mesh>
      {/* arm */}
      <mesh position={[(x + headX) / 2, GROUND_Y + LAMP_HEIGHT - 0.06, z]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, Math.abs(headX - x), 6]} />
        <meshStandardMaterial color="#14161c" roughness={0.75} metalness={0.5} />
      </mesh>
      {/* lens */}
      <mesh position={[headX, GROUND_Y + LAMP_HEIGHT - 0.16, z]}>
        <sphereGeometry args={[0.17, 12, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65]} />
        <meshBasicMaterial
          color={live ? "#fff0cf" : "#22242c"}
          toneMapped={false}
          fog={false}
        />
      </mesh>

      {live && (
        <>
          <sprite position={[headX, GROUND_Y + LAMP_HEIGHT - 0.2, z]} scale={[3.6, 3.6, 1]}>
            <spriteMaterial
              map={texture}
              color={LAMP_COLOR}
              opacity={0.55}
              transparent
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
              fog={false}
            />
          </sprite>
          <LightPool
            position={[headX, GROUND_Y + 0.008, z]}
            radius={3.1}
            opacity={0.42}
            color={LAMP_COLOR}
            texture={texture}
          />
        </>
      )}
    </group>
  );
}

/**
 * Wrap/repeat setup for the backdrop photo.
 *
 * Hoisted to module scope on purpose: drei runs this from a useLayoutEffect keyed
 * on the callback's identity, so an inline closure would re-run it every render.
 * It also has to be a load callback rather than a useMemo — useMemo must stay
 * side-effect free, and this mutates the loader's cached texture.
 */
function configureBackdrop(tex: THREE.Texture) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(BACKDROP.repeatX, 1);
  tex.offset.set(BACKDROP.offsetX, 0);
  tex.needsUpdate = true;
}

export function StreetNight() {
  const backdrop = useTexture("/street_night.webp", configureBackdrop);
  const glow = useGlowTexture();

  return (
    <>
      <color attach="background" args={[FOG_COLOR]} />
      {/* Density is tuned so the vehicle at 3–4 m is untouched while the backdrop
          at 30 m loses ~60% contrast — that's what pushes focus onto the auto. */}
      <fogExp2 attach="fog" args={[FOG_COLOR, 0.032]} />

      {/* ------------------------------------------------------- backdrop */}
      <mesh position={[0, BACKDROP.centerY, 0]} rotation={[0, 0, 0]}>
        <cylinderGeometry
          args={[BACKDROP.radius, BACKDROP.radius, BACKDROP.height, 64, 1, true]}
        />
        <meshBasicMaterial
          map={backdrop}
          side={THREE.BackSide}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>

      {/* --------------------------------------------------- wet tarmac */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND_Y, 0]} receiveShadow>
        <planeGeometry args={[150, 150]} />
        <MeshReflectorMaterial
          resolution={512}
          blur={[380, 90]}
          mixBlur={1.1}
          mixStrength={4.2}
          mixContrast={1.05}
          depthScale={0.9}
          minDepthThreshold={0.3}
          maxDepthThreshold={1.4}
          depthToBlurRatioBias={0.25}
          distortion={0.18}
          mirror={0.62}
          color="#141a24"
          roughness={0.72}
          metalness={0.35}
        />
      </mesh>

      {/* Broad amber wash on the tarmac around the vehicle. The reflector alone only
          mirrors what is above it, and at night that is mostly darkness, so the road
          immediately around the auto needs its own light to read as a surface. */}
      <LightPool
        position={[0, GROUND_Y + 0.004, 1.2]}
        radius={7.5}
        opacity={0.2}
        color="#ffa24d"
        texture={glow}
      />
      {/* Second, wider wash up the road behind the vehicle. The intro spends its first
          half looking down at this stretch from 3–6 m up, where the backdrop cylinder
          is out of shot and the tarmac is most of the frame. Sits 1 mm lower than the
          one above so the two never z-fight. */}
      <LightPool
        position={[0.4, GROUND_Y + 0.003, -4.6]}
        radius={8.8}
        opacity={0.15}
        color="#ffa24d"
        texture={glow}
      />

      {/* --------------------------------------------------- street lamps */}
      {LAMPS.map((l) => (
        <StreetLamp key={`${l.x}:${l.z}`} {...l} texture={glow} />
      ))}

      {/* ------------------------------------------------------- ambience */}
      {/* Local cubemap built from four Lightformer rects — no HDRI download, so
          this works offline where <Environment preset="..."/> would 404.
          frames={1} bakes it once instead of every frame.

          This is load-bearing, not polish: the body is metalness 0.72, so most of
          its response is reflection. Without an environment to reflect, the
          vehicle renders as a flat silhouette no matter how the lights are set.
          Intensities are deliberately low — Fresnel reaches ~0.66 at grazing
          angles and a low-poly body is mostly grazing facets, so a bright key
          turns the whole auto into solid gold. */}
      <Environment frames={1} resolution={256} environmentIntensity={1}>
        <color attach="background" args={[NIGHT_ENV]} />
        {/* warm key, high on the camera side */}
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#ffc57a"
          position={[6.2, 6.6, 4.2]}
          scale={[9, 9, 1]}
          target={[0, 0, 0]}
        />
        {/* cool fill from behind — separates the silhouette from the backdrop */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#8fb0ee"
          position={[-5.5, 4.5, -7.0]}
          scale={[14, 10, 1]}
          target={[0, 0, 0]}
        />
        {/* amber street-level bounce, wraps the lower bodywork */}
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#ffa24d"
          position={[2.5, -1.5, 9.5]}
          scale={[12, 6, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.3}
          color="#ffb65e"
          position={[-8.5, 0.5, 3.0]}
          scale={[12, 7, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      {/* Cool skylight from above, so unlit bodywork isn't pure black. */}
      <hemisphereLight args={["#38507a", "#080a10", 0.55]} />
      <ambientLight intensity={0.11} color="#7f9bd0" />

      {/* The two lamps bracketing the vehicle get real lights — enough to model
          the bodywork without paying for eight. Positions match LAMPS[0]/[1]. */}
      <pointLight
        position={[-3.25 + LAMP_ARM, GROUND_Y + LAMP_HEIGHT - 0.2, 1.2]}
        intensity={42}
        distance={16}
        decay={2}
        color={LAMP_COLOR}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0008}
      />
      <pointLight
        position={[3.25 - LAMP_ARM, GROUND_Y + LAMP_HEIGHT - 0.2, -1.6]}
        intensity={34}
        distance={16}
        decay={2}
        color="#ffc477"
      />
      {/* Cold rim from behind, to separate the silhouette from the backdrop. */}
      <directionalLight position={[-5, 4.5, -7]} intensity={0.8} color="#6f8fd6" />
    </>
  );
}

useTexture.preload("/street_night.webp");
