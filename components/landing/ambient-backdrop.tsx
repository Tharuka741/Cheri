"use client";

import { useEffect, useRef } from "react";

/**
 * Fixed page backdrop: two slow-drifting brand glows, fine grain, and a
 * soft light that trails the pointer on devices that have one.
 */
export function AmbientBackdrop() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const glow = glowRef.current;
    if (!glow) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 3;
    let cx = x;
    let cy = y;

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      glow.style.opacity = "1";
    };
    const loop = () => {
      cx += (x - cx) * 0.08;
      cy += (y - cy) * 0.08;
      glow.style.transform = `translate3d(${cx - 300}px, ${cy - 300}px, 0)`;
      frame = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    frame = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-canvas"
    >
      <div className="animate-drift absolute -left-[20%] -top-[25%] size-[70vmax] rounded-full bg-[radial-gradient(circle,rgba(255,31,143,0.22),transparent_62%)]" />
      <div
        className="animate-drift absolute -bottom-[30%] -right-[20%] size-[75vmax] rounded-full bg-[radial-gradient(circle,rgba(160,50,232,0.2),transparent_62%)]"
        style={{ animationDelay: "-11s", animationDuration: "28s" }}
      />
      <div
        ref={glowRef}
        className="absolute left-0 top-0 size-[600px] rounded-full bg-[radial-gradient(circle,rgba(255,79,163,0.10),transparent_65%)] opacity-0 transition-opacity duration-700"
      />
      {/* Grain keeps the gradients from banding and gives the dark some texture. */}
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
}
