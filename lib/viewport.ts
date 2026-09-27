import type { Viewport } from "next";

/**
 * Shared by both root layouts (app/[locale]/layout.tsx, app/auth/layout.tsx).
 * - `viewportFit: "cover"` makes `env(safe-area-inset-*)` real on iPhones,
 *   which the tab bar, chat header and composer already pad for.
 * - `interactiveWidget: "resizes-content"`: on Android Chrome the on-screen
 *   keyboard shrinks the page (and `dvh`), so the chat composer sits right
 *   above it. iOS Safari ignores this; AppShell's useVisualViewport covers it.
 * Zoom stays allowed (accessibility); inputs are 16px on touch screens
 * (globals.css) so iOS doesn't auto-zoom on focus instead.
 */
export const APP_VIEWPORT: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#08050a",
};
