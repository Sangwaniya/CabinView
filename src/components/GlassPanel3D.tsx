"use client";

import { useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, MeshTransmissionMaterial, Html } from "@react-three/drei";
import * as THREE from "three";
import { scroll } from "./scrollProgress";
import {
  heroGateIsOpen,
  heroGateIsShut,
  subscribeHeroGate,
} from "./introProgress";

interface GlassPanel3DProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
  depth?: number;
  radius?: number;
  roughness?: number;
  /** If true, panel fades out as user scrolls down. */
  fadeOnScroll?: boolean;
  children?: React.ReactNode;
}

/**
 * A physically-based frosted-glass card rendered inside the Three.js scene.
 *
 * Uses drei's `MeshTransmissionMaterial` which takes an FBO pass of the scene
 * behind the mesh and refracts it through a rough glass volume — giving real
 * glass distortion, chromatic aberration, and specular highlights without any
 * `backdrop-filter` CSS (which Chromium cannot apply to a WebGL canvas).
 *
 * HTML content is projected onto the glass surface via drei's `<Html transform>`.
 */
export default function GlassPanel3D({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 3.6,
  height = 2.2,
  depth = 0.06,
  radius = 0.12,
  roughness = 0.22,
  fadeOnScroll = false,
  children,
}: GlassPanel3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<any>(null);
  const htmlContainerRef = useRef<HTMLDivElement>(null);

  // Subscribe to the hero gate so we don't show the panel until the intro flight finishes
  const landed = useSyncExternalStore(
    subscribeHeroGate,
    heroGateIsOpen,
    heroGateIsShut
  );

  // Start the panel hidden (scale 0)
  const currentScale = useRef(0);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // 1. Handle Intro Animation
    const targetScale = landed ? 1 : 0;
    currentScale.current = THREE.MathUtils.damp(
      currentScale.current,
      targetScale,
      4,
      delta
    );

    groupRef.current.scale.setScalar(currentScale.current);
    groupRef.current.visible = currentScale.current > 0.01;

    let htmlOpacity = landed ? 1 : 0;

    // 2. Handle Scroll Parallax
    if (fadeOnScroll && groupRef.current.visible) {
      const opacity = THREE.MathUtils.clamp(1 - scroll.progress * 6.67, 0, 1);
      
      if (materialRef.current) {
        materialRef.current.transparent = true;
        materialRef.current.opacity = opacity;
      }
      
      htmlOpacity = landed ? opacity : 0;
      
      if (opacity <= 0.01) {
        groupRef.current.visible = false;
      } else {
        // Slight parallax push on scroll
        groupRef.current.position.y = (position?.[1] ?? 0) + scroll.progress * 0.3;
      }
    }

    if (htmlContainerRef.current) {
      htmlContainerRef.current.style.opacity = String(htmlOpacity);
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={rotation}>
      {/* 3D glass slab with rounded corners */}
      <RoundedBox
        args={[width, height, depth]}
        radius={radius}
        smoothness={16}
      >
        <MeshTransmissionMaterial
          ref={materialRef}
          transmission={1}
          thickness={0.25}
          roughness={0.12}
          ior={1.5}
          chromaticAberration={0.05}
          anisotropy={0.1}
          distortion={0.8}
          distortionScale={0.5}
          temporalDistortion={0.2}
          samples={8}
          resolution={512}
          color="#ffffff"
        />
      </RoundedBox>

      {/* HTML content projected onto the front face of the glass */}
      {children && (
        <Html
          transform
          scale={width / 420}
          position={[0, 0, depth / 2 + 0.01]}
          className="pointer-events-auto select-none"
          style={{ pointerEvents: "auto" }}
          zIndexRange={[100, 0]}
        >
          <div 
            ref={htmlContainerRef}
            style={{ width: `420px` }} 
            className="flex flex-col items-center justify-center p-6"
          >
            {children}
          </div>
        </Html>
      )}
    </group>
  );
}
