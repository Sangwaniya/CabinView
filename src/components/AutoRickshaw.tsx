"use client";

import * as THREE from "three";
import React, { forwardRef, useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";

import { intro } from "./introProgress";

const MODEL = "/autorickshaw_with_cabinview_screen.glb";

/**
 * Lamp geometry, measured off the GLB in world space (metres, +Z = front).
 * These match the actual lens/lamp faces in the mesh, so the emissive quads sit
 * flush on them instead of floating.
 */
const HEADLIGHT = { pos: [0, 0.6882, 1.3695] as const, radius: 0.102 };
const TAIL = {
  z: -1.5005,
  y: 0.7832,
  x: 0.5747,
  w: 0.1174,
  h: 0.2168,
};

/**
 * Ad screen centre, measured off the GLB after the panel was enlarged and raised on
 * the seat back. Drives the screen-spill light below, so it has to track the mesh —
 * left at the old y 1.13 the spill lit the upholstery under the panel instead of the
 * panel's own surroundings. Same value as introPath.ts's final look-at target.
 */
const SCREEN = { x: -0.0301, y: 1.1833, z: -0.0858 };

/**
 * Prepare a texture for the ad display. Pass this straight to whichever loader
 * you use, so the texture is configured once, at load, before it reaches the
 * material:
 *
 *   const tex = useTexture("/ad.jpg", configureAdTexture);           // image
 *   const tex = useVideoTexture("/ad.mp4");  configureAdTexture(tex); // video
 *   <AutoRickshaw adTexture={tex} />
 *
 * flipY is the trap worth knowing about. GLTFLoader sets flipY=false on textures
 * embedded in a glTF, because glTF puts the UV origin at the top-left — but a
 * texture from useTexture or useVideoTexture defaults to flipY=true. The display
 * quad's v=0 edge is its physical top, so skipping this renders the ad upside
 * down.
 *
 * The quad is exactly 16:9 (44.5 × 25.0 cm) with clean 0→1 UVs, so 16:9 content
 * fills it corner to corner with no letterboxing and no horizontal flip.
 */
export function configureAdTexture(tex: THREE.Texture) {
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
}

/**
 * Night palette.
 *
 * IMPORTANT: body, tyre and cloth all share a 1024² baseColorTexture in the GLB,
 * and three.js computes albedo as `color * texel` — so setting `color` alone does
 * NOT replace the atlas, it tints it. The atlas is dark (area-weighted mean luma:
 * body 0.294, tyre 0.157, cloth 0.253), so tinting on top of it lands the body
 * around 3.4× darker than these values suggest and the vehicle collapses into a
 * silhouette at night.
 *
 * So `map` is dropped for these three and the palette becomes the true albedo.
 * That is also what tools/compose.py models, which is what makes its exposure
 * numbers predictive. The atlas is worth keeping only for the parts it actually
 * detail — headlight chrome, wheel hubs, the instrument cluster — none of which
 * survive being tinted to graphite anyway.
 *
 * Change these four values to restyle the vehicle.
 */
const PALETTE = {
  body: "#333a45",
  cloth: "#191c22",
  tyre: "#0d0f12",
  bezel: "#15171b",
};

/**
 * three.js punctual lights are in candela with 1/d² falloff, clamped at d=0.1 m.
 * Everything in a cabin is 0.2–0.5 m from everything else, so interior fills need
 * intensities well under 1 or they blow out instantly. These are measured, not
 * guessed — see tools/compose.py.
 */
const LIGHTS = {
  headlightBeam: 26,
  headlightFill: 0.15,
  tailFill: 0.06,
  screenSpill: 0.22,
  cabinDome: 0.1,
};

/** Radial-gradient sprite used for every lamp bloom (no postprocessing needed). */
function makeGlowTexture(): THREE.Texture {
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, "rgba(255,255,255,1)");
  g.addColorStop(0.12, "rgba(255,255,255,0.82)");
  g.addColorStop(0.32, "rgba(255,255,255,0.30)");
  g.addColorStop(0.62, "rgba(255,255,255,0.07)");
  g.addColorStop(1.0, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type GlowProps = {
  position: readonly [number, number, number];
  size: number;
  color: string;
  opacity: number;
  texture: THREE.Texture;
  /**
   * Direction the real lamp points. A sprite always turns to face the camera, so
   * unlike the emissive lens quad behind it there's no backface culling to hide
   * it — without this the tail bloom hangs in mid-air off the rear corner while
   * the lamp itself is correctly culled. Omit for an omnidirectional glow.
   */
  facing?: readonly [number, number, number];
};

/** Camera-facing additive bloom. depthWrite off so it never darkens what's behind. */
function Glow({ position, size, color, opacity, texture, facing }: GlowProps) {
  return (
    <sprite
      position={position as unknown as THREE.Vector3Tuple}
      scale={[size, size, 1]}
      userData={{
        baseOpacity: opacity,
        facing: facing ? new THREE.Vector3(...facing) : undefined,
      }}
    >
      <spriteMaterial
        map={texture}
        color={color}
        opacity={opacity}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
        fog={false}
      />
    </sprite>
  );
}

export type AutoRickshawProps = {
  /**
   * What plays on the ad display. Leave undefined to keep the artwork baked into
   * the GLB. Must be prepared with `configureAdTexture` first — see there for
   * why, and for the image/video usage examples.
   */
  adTexture?: THREE.Texture | null;
};

export const AutoRickshaw = forwardRef<THREE.Group, AutoRickshawProps>(function AutoRickshaw(
  { adTexture = null },
  ref
) {
  const { scene } = useGLTF(MODEL);
  const glowTex = useMemo(() => makeGlowTexture(), []);
  useEffect(() => () => glowTex.dispose(), [glowTex]);

  /**
   * Clone so the cached GLTF is never mutated (StrictMode mounts twice), then
   * retune every material for a night shot. Using <primitive> on the cloned
   * scene keeps the whole node hierarchy — including the appended
   * CabinView_Screen node — instead of hand-listing meshes.
   */
  const model = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const src = mesh.material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[];
      const clone = (m: THREE.MeshStandardMaterial) => {
        const mat = m.clone();
        switch (mat.name) {
          case "body":
            mat.map = null; // see PALETTE — the atlas would tint to near-black
            mat.color = new THREE.Color(PALETTE.body);
            mat.roughness = 0.34;
            mat.metalness = 0.72;
            mat.envMapIntensity = 1.15;
            break;

          case "glass":
            // The passenger has to be able to see the street through this from
            // inside the cabin, so it stays genuinely transparent and
            // double-sided, and never writes depth.
            //
            // envMapIntensity is above 1 on purpose: at opacity 0.15 the whole
            // material can only ever contribute 15% of what it reflects, so it
            // needs a strong environment to read as glass rather than as haze.
            // This is the one surface tools/compose.py skips, so treat its
            // look as unverified until it's seen in a browser.
            mat.transparent = true;
            mat.opacity = 0.15;
            mat.roughness = 0.05;
            mat.metalness = 0.0;
            mat.side = THREE.DoubleSide;
            mat.depthWrite = false;
            mat.envMapIntensity = 2.2;
            mat.color = new THREE.Color("#cfe4ef");
            break;

          case "tyre":
            mat.map = null;
            mat.color = new THREE.Color(PALETTE.tyre);
            mat.roughness = 0.92;
            mat.metalness = 0.05;
            break;

          case "cloth":
            mat.map = null;
            mat.color = new THREE.Color(PALETTE.cloth);
            mat.roughness = 0.85;
            mat.metalness = 0.04;
            mat.side = THREE.DoubleSide; // seen from inside the cabin too
            break;

          case "screen_bezel":
            mat.roughness = 0.42;
            mat.metalness = 0.55;
            mat.color = new THREE.Color(PALETTE.bezel);
            break;

          case "cabin_view_screen": {
            // Self-lit display: the artwork drives the emission, so the wordmark
            // glows in the dark cabin. toneMapped=false keeps it crisp instead of
            // letting ACES roll it off to mud.
            //
            // `adTexture` (if supplied) replaces the baked artwork — the seam for
            // future image/video content. Note it is only *read* here, never
            // configured: it belongs to the caller's loader cache, so it must
            // arrive already prepared via configureAdTexture.
            const content = adTexture ?? mat.map;
            mat.map = content;
            mat.emissive = new THREE.Color("#ffffff");
            mat.emissiveMap = content;
            mat.emissiveIntensity = 1.8;
            mat.roughness = 0.14;
            mat.metalness = 0.0;
            mat.toneMapped = false;
            break;
          }
        }
        mat.needsUpdate = true;
        return mat;
      };

      mesh.material = Array.isArray(src) ? src.map(clone) : clone(src);
    });
    return root;
  }, [scene, adTexture]);

  useEffect(() => {
    return () => {
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const m = mesh.material;
        if (Array.isArray(m)) {
          m.forEach((x) => x.dispose());
        } else {
          m.dispose();
        }
      });
    };
  }, [model]);

  // Lamp bloom is loud from outside and distracting once the camera is in the
  // cabin, so fade the sprites out as the camera goes through the side opening.
  //
  // `intro.interior` is read straight off the shared clock rather than taken as a
  // prop: it changes every frame of the flight and only this loop consumes it, so
  // a prop would mean a React re-render per frame for a value React never displays.
  const lampGroup = useRef<THREE.Group>(null);
  const beam = useRef<THREE.SpotLight>(null);
  const _toCam = useMemo(() => new THREE.Vector3(), []);
  const _world = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const outside = 1 - THREE.MathUtils.clamp(intro.interior, 0, 1);
    const flicker = 0.97 + Math.sin(t * 2.3) * 0.02 + Math.sin(t * 7.1) * 0.01;
    if (lampGroup.current) {
      lampGroup.current.traverse((o) => {
        const sp = o as THREE.Sprite;
        const mat = sp.material as THREE.SpriteMaterial | undefined;
        if (!mat || sp.userData.baseOpacity === undefined) return;
        // Hide the bloom once we've swung round behind its lamp.
        let facing = 1;
        const dir = sp.userData.facing as THREE.Vector3 | undefined;
        if (dir) {
          _toCam.copy(state.camera.position).sub(sp.getWorldPosition(_world)).normalize();
          facing = THREE.MathUtils.smoothstep(_toCam.dot(dir), -0.05, 0.45);
        }
        mat.opacity = sp.userData.baseOpacity * (0.28 + 0.72 * outside) * flicker * facing;
        mat.visible = mat.opacity > 0.004;
      });
    }
    if (beam.current) beam.current.intensity = LIGHTS.headlightBeam * (0.35 + 0.65 * outside) * flicker;
  });

  return (
    <group ref={ref} dispose={null}>
      <primitive object={model} />

      {/* ---------------------------------------------------------- headlight */}
      <group position={[HEADLIGHT.pos[0], HEADLIGHT.pos[1], HEADLIGHT.pos[2]]}>
        {/* emissive lens sitting flush on the reflector face */}
        <mesh>
          <circleGeometry args={[HEADLIGHT.radius, 32]} />
          <meshBasicMaterial color="#fff4d6" toneMapped={false} />
        </mesh>
        {/* hot inner filament */}
        <mesh position={[0, 0, 0.004]}>
          <circleGeometry args={[HEADLIGHT.radius * 0.45, 24]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      </group>

      {/* real light thrown down the road */}
      <spotLight
        ref={beam}
        position={[0, 0.72, 1.42]}
        target-position={[0, -0.019, 7]}
        angle={0.5}
        penumbra={0.75}
        distance={16}
        decay={2}
        intensity={LIGHTS.headlightBeam}
        color="#ffe6b8"
      />
      <pointLight
        position={[0, 0.69, 1.62]}
        intensity={LIGHTS.headlightFill}
        distance={2.4}
        decay={2}
        color="#ffdca8"
      />

      {/* --------------------------------------------------------- tail lamps */}
      {[-TAIL.x, TAIL.x].map((x) => (
        <group key={x} position={[x, TAIL.y, TAIL.z]} rotation={[0, Math.PI, 0]}>
          <mesh>
            <planeGeometry args={[TAIL.w, TAIL.h]} />
            <meshBasicMaterial color="#ff2a18" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.003]}>
            <planeGeometry args={[TAIL.w * 0.55, TAIL.h * 0.62]} />
            <meshBasicMaterial color="#ff7a5e" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {[-TAIL.x, TAIL.x].map((x) => (
        <pointLight
          key={`tl-${x}`}
          position={[x, TAIL.y, TAIL.z - 0.28]}
          intensity={LIGHTS.tailFill}
          distance={1.6}
          decay={2}
          color="#ff3a22"
        />
      ))}

      {/* ------------------------------------------------------ lamp blooms */}
      <group ref={lampGroup}>
        <Glow
          position={[HEADLIGHT.pos[0], HEADLIGHT.pos[1], HEADLIGHT.pos[2] + 0.02]}
          size={1.15}
          color="#ffd79a"
          opacity={0.55}
          texture={glowTex}
          facing={[0, 0, 1]}
        />
        <Glow
          position={[HEADLIGHT.pos[0], HEADLIGHT.pos[1], HEADLIGHT.pos[2] + 0.02]}
          size={0.42}
          color="#fffaf0"
          opacity={0.7}
          texture={glowTex}
          facing={[0, 0, 1]}
        />
        {[-TAIL.x, TAIL.x].map((x) => (
          <Glow
            key={`g-${x}`}
            position={[x, TAIL.y, TAIL.z - 0.02]}
            size={0.44}
            color="#ff3b22"
            opacity={0.8}
            texture={glowTex}
            facing={[0, 0, -1]}
          />
        ))}
      </group>

      {/* --------------------------------------------- cabin + screen spill */}
      {/* Amber wash the display throws onto the seat and the driver's back. */}
      <pointLight
        position={[SCREEN.x, SCREEN.y + 0.02, SCREEN.z - 0.3]}
        intensity={LIGHTS.screenSpill}
        distance={1.5}
        decay={2}
        color="#ffb347"
      />
      {/* Faint dome light under the roof so the interior isn't pitch black. */}
      <pointLight
        position={[0, 1.72, -0.55]}
        intensity={LIGHTS.cabinDome}
        distance={2.2}
        decay={2}
        color="#ffd9a8"
      />
    </group>
  );
});

useGLTF.preload(MODEL);
