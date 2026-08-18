"use client";

import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";
import { scroll } from "./scrollProgress";

export default function PassingText3D() {
  const rightGroupRef = useRef<THREE.Group>(null);
  const leftGroupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const zPos = -scroll.progress * 45;
    if (rightGroupRef.current) {
      rightGroupRef.current.position.z = zPos;
    }
    if (leftGroupRef.current) {
      leftGroupRef.current.position.z = zPos;
    }
  });

  // Position words far ahead along Z, moving back as user scrolls.
  // The camera sits at Z = -1.22 facing Z = 0 (and onwards to +Z).
  return (
    <>
      {/* RIGHT SIDE FLANK (X = 3.5) */}
      <group ref={rightGroupRef} position={[3.5, 1.4, 0]}>
        {/* Facing left towards the camera: Y-rotation -Math.PI / 2 */}
        <Text
          position={[0, 0, 14]}
          rotation={[0, -Math.PI / 2, 0]}
          fontSize={1.2}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          material-toneMapped={false}
        >
          Unskippable.
        </Text>
        <Text
          position={[0, 0, 27.5]}
          rotation={[0, -Math.PI / 2, 0]}
          fontSize={1.2}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          material-toneMapped={false}
        >
          Unignorable.
        </Text>
        <Text
          position={[0, 0, 41]}
          rotation={[0, -Math.PI / 2, 0]}
          fontSize={1.2}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          material-toneMapped={false}
        >
          Unrivaled.
        </Text>
      </group>

      {/* LEFT SIDE FLANK (X = -3.5) */}
      <group ref={leftGroupRef} position={[-3.5, 1.4, 0]}>
        {/* Facing right towards the camera: Y-rotation Math.PI / 2 */}
        <Text
          position={[0, 0, 14]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={1.2}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          material-toneMapped={false}
        >
          Unskippable.
        </Text>
        <Text
          position={[0, 0, 27.5]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={1.2}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          material-toneMapped={false}
        >
          Unignorable.
        </Text>
        <Text
          position={[0, 0, 41]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={1.2}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          material-toneMapped={false}
        >
          Unrivaled.
        </Text>
      </group>
    </>
  );
}
