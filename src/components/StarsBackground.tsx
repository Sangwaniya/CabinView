"use client";

import { useEffect, useRef } from "react";

export default function StarsBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const starCv = canvasRef.current;
    if (!starCv) return;

    const sctx = starCv.getContext("2d", { alpha: false });
    if (!sctx) return;

    // Math constants
    const TAU = Math.PI * 2;
    const STAR_FOV = 75,
      STAR_BALL = 1.2,
      STAR_CAM = 1.0,
      STAR_NEAR = 0.1,
      STAR_ROLL = Math.PI / 4;
    const STAR_RX = -0.1,
      STAR_RY = -0.0667,
      STAR_SIZE = 0.0021,
      STAR_MAX = 2.6,
      STAR_PTR = 0.05;
    const STAR_SCROLL = 0.00012,
      STAR_ALPHA = 0.62;

    const parts: { x: number; y: number; z: number }[] = [];
    let sw = 0,
      sh = 0;
    let starRX = 0,
      starRY = 0;
    let starProj = 1;
    let dpr = 1;

    const STAR_BUCKETS = 14;
    const starFill: string[] = [];
    const starBins: number[][] = [];

    const ptr = { x: 0, y: 0 };
    const handleMouseMove = (e: MouseEvent) => {
      ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
      ptr.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("mousemove", handleMouseMove);

    // Setup shades for the stars (using a light grey marble color)
    for (let i = 0; i < STAR_BUCKETS; i++) {
      starFill.push(
        "rgba(216, 212, 205, " +
          (STAR_ALPHA * (i + 0.5) / STAR_BUCKETS).toFixed(3) +
          ")"
      );
      starBins.push([]);
    }

    function gauss() {
      const u = 1 - Math.random();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random());
    }

    // Generate the 3D volume of stars
    function seedStars() {
      const n = 1667;
      parts.length = 0;
      for (let i = 0; i < n; i++) {
        const x = gauss(),
          y = gauss(),
          z = gauss();
        const m = Math.sqrt(x * x + y * y + z * z) || 1;
        const r = STAR_BALL * Math.cbrt(Math.random());
        parts.push({ x: (x / m) * r, y: (y / m) * r, z: (z / m) * r });
      }
    }

    // Handle window resizing and canvas resolution scaling
    function fit() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!starCv) return;
      const sr = starCv.getBoundingClientRect();
      sw = sr.width;
      sh = sr.height;
      starCv.width = Math.max(1, Math.round(sw * dpr));
      starCv.height = Math.max(1, Math.round(sh * dpr));

      // Clear canvas with background color on resize
      sctx!.fillStyle = "#0B0B0C"; // Same as CSS body background
      sctx!.fillRect(0, 0, starCv.width, starCv.height);

      sctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      starProj = (sh / 2) / Math.tan((STAR_FOV * (Math.PI / 180)) / 2);
    }

    // The main render loop
    function drawStars(dt: number) {
      if (!sw || !sh || !parts.length) return;

      // Paint background
      sctx!.fillStyle = "#0B0B0C";
      sctx!.fillRect(0, 0, sw, sh);

      const sec = Math.min(0.05, dt / 1000);
      starRX += STAR_RX * sec;
      starRY += STAR_RY * sec;
      if (starRX < -TAU) starRX += TAU;
      else if (starRX > TAU) starRX -= TAU;
      if (starRY < -TAU) starRY += TAU;
      else if (starRY > TAU) starRY -= TAU;

      const cx = Math.cos(starRX),
        sx = Math.sin(starRX);
      const ry = starRY + window.scrollY * STAR_SCROLL;
      const cy = Math.cos(ry),
        sy = Math.sin(ry);
      const cr = Math.cos(STAR_ROLL),
        sr = Math.sin(STAR_ROLL);

      const ex = ptr.x * STAR_PTR,
        ey = ptr.y * STAR_PTR;
      const ox2 = sw / 2,
        oy2 = sh / 2;
      let i, b;

      for (i = 0; i < STAR_BUCKETS; i++) starBins[i].length = 0;

      for (i = 0; i < parts.length; i++) {
        const p = parts[i];
        const y1 = p.y * cx - p.z * sx;
        const z1 = p.y * sx + p.z * cx;
        const x2 = p.x * cy + z1 * sy;
        const z2 = -p.x * sy + z1 * cy;
        const wx = x2 * cr - y1 * sr;
        const wy = x2 * sr + y1 * cr;

        const d = STAR_CAM - z2;
        if (d < STAR_NEAR) continue;

        const inv = starProj / d;
        const px = ox2 + (wx - ex) * inv;
        const py = oy2 - (wy - ey) * inv;
        if (px < -4 || px > sw + 4 || py < -4 || py > sh + 4) continue;

        let rad = (STAR_SIZE * starProj) / d;
        let a = STAR_ALPHA;
        if (rad > STAR_MAX) rad = STAR_MAX;
        else if (rad < 1) {
          a *= rad * rad;
          rad = 0.5;
        }

        b = (a / STAR_ALPHA * STAR_BUCKETS) | 0;
        if (b < 0) b = 0;
        else if (b >= STAR_BUCKETS) b = STAR_BUCKETS - 1;
        starBins[b].push(px, py, rad);
      }

      for (b = 0; b < STAR_BUCKETS; b++) {
        const bin = starBins[b];
        if (!bin.length) continue;
        sctx!.fillStyle = starFill[b];
        sctx!.beginPath();
        for (i = 0; i < bin.length; i += 3) {
          sctx!.moveTo(bin[i] + bin[i + 2], bin[i + 1]);
          sctx!.arc(bin[i], bin[i + 1], bin[i + 2], 0, TAU);
        }
        sctx!.fill();
      }
    }

    let lastTime = 0;
    let animationFrameId: number;
    let isVisible = false;

    function loop(now: number) {
      if (!isVisible) return;
      const dt = now - lastTime;
      lastTime = now;
      drawStars(dt);
      animationFrameId = requestAnimationFrame(loop);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const nextVisible = entry.isIntersecting;
        if (nextVisible && !isVisible) {
          isVisible = true;
          lastTime = performance.now();
          animationFrameId = requestAnimationFrame(loop);
        } else if (!nextVisible && isVisible) {
          isVisible = false;
          cancelAnimationFrame(animationFrameId);
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(starCv);

    window.addEventListener("resize", fit);

    seedStars();
    fit();

    return () => {
      observer.disconnect();
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", fit);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="absolute inset-0 w-full h-full z-0 pointer-events-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
