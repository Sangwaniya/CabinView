"use client";

import dynamic from "next/dynamic";
import MainUI from "@/components/MainUI";

/**
 * The WebGL canvas is client-only: it touches `document` at module scope (canvas
 * textures for the lamp glows) and there's nothing meaningful to prerender, so
 * skipping SSR avoids a hydration mismatch and keeps three.js out of the server
 * bundle.
 */
const Scene = dynamic(() => import("@/components/Scene"), { ssr: false });

export default function Home() {
  return (
    <main className="relative w-full">
      <Scene />
      <MainUI />
    </main>
  );
}
