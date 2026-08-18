"use client";

import React from "react";

interface LiquidGlassProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * A highly advanced Liquid Glass surface wrapper.
 * It applies SVG displacement + backdrop blur for a physical, refractive "liquid" effect.
 *
 * MUST ONLY BE USED ON FIXED OR STATIONARY SURFACES, as `backdrop-filter` over a WebGL
 * canvas forces the browser to sample every frame, destroying performance if the element moves.
 */
export default function LiquidGlass({ children, className = "", ...props }: LiquidGlassProps) {
  return (
    <div className={`relative overflow-hidden liquid-glass-surface ${className}`} {...props}>
      {children}
    </div>
  );
}
