"use client";

import { useEffect } from "react";

/**
 * Keeps `--app-vh` / `--app-vv-top` on <html> equal to the visual
 * viewport — the part of the screen actually visible above the on-screen
 * keyboard. AppShell sizes and positions itself with these, so an open
 * chat's header and composer both stay on screen while typing.
 *
 * Needed for iOS Safari: it doesn't shrink the page (or `dvh`) when the
 * keyboard opens, it slides the whole page up instead, which pushed the
 * chat header off the top. Android Chrome already resizes the page
 * (`interactiveWidget` in lib/viewport.ts); there these match the window,
 * so this is a no-op.
 *
 * While pinch-zoomed the visual viewport shrinks too, but the layout
 * shouldn't follow it — the vars are cleared and the CSS fallbacks
 * (`100dvh`, `0px`) apply.
 */
export function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement.style;
    let frame = 0;

    function apply() {
      if (!vv) return;
      if (vv.scale > 1.01) {
        root.removeProperty("--app-vh");
        root.removeProperty("--app-vv-top");
        return;
      }
      root.setProperty("--app-vh", `${Math.round(vv.height)}px`);
      root.setProperty("--app-vv-top", `${Math.max(0, Math.round(vv.offsetTop))}px`);
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    }

    apply();
    vv.addEventListener("resize", schedule);
    vv.addEventListener("scroll", schedule);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", schedule);
      vv.removeEventListener("scroll", schedule);
      root.removeProperty("--app-vh");
      root.removeProperty("--app-vv-top");
    };
  }, []);
}
