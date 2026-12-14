import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DreamPulse",
    short_name: "DreamPulse",
    description: "Transparent time tracking for teams.",
    start_url: "/me",
    display: "standalone",
    background_color: "#0b0907",
    theme_color: "#fa6436",
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/apple-icon.png", type: "image/png", sizes: "512x512" },
    ],
  };
}
