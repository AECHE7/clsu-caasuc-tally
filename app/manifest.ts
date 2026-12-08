import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CAASUC 3 RCAF 2026 — Live Medal Tally",
    short_name: "CAASUC 3 Tally",
    description:
      "Live medal tally, 5-day program, NEUST venue map, and CLSU Collegian news for CAASUC 3 RCAF 2026.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d0f11",
    theme_color: "#0d0f11",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/logos/clsu-cao-white.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
