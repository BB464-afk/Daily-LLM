import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HB Pulse — AI Intelligence",
    short_name: "HB Pulse",
    description:
      "Stay informed. Think ahead. Internal AI intelligence publication for Hidden Brains employees.",
    start_url: "/today",
    display: "standalone",
    background_color: "#FAFAF8",
    theme_color: "#042940",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/hb-pulse-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
