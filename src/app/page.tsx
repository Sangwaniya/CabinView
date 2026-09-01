"use client";

import dynamic from "next/dynamic";
import MainUI from "@/components/MainUI";

// The canvas frames component doesn't need SSR since it relies on window and scrolling
const CanvasFrames = dynamic(() => import("@/components/CanvasFrames"), { ssr: false });

export default function Home() {
  return (
    <main className="relative w-full">
      <CanvasFrames />
      <MainUI />
    </main>
  );
}
