import type { MetadataRoute } from "next";

// Web app manifest (served at /manifest.webmanifest and linked automatically).
// Based on Assets/favicons/site.webmanifest, with the name filled in and the
// colors set to the site's dark canvas instead of the generator's white.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Chèri",
    short_name: "Chèri",
    start_url: "/",
    display: "standalone",
    background_color: "#08050a",
    theme_color: "#08050a",
    icons: [
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
