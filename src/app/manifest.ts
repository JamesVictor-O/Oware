import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Oware",
    short_name: "Oware",
    description: "Get paid in any token. Spend in your own currency.",
    start_url: "/app",
    display: "standalone",
    background_color: "#10160F",
    theme_color: "#10160F",
    icons: [
      {
        src: "/oware-logo/png/app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/oware-logo/png/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      // Full-bleed square, safe for Android's adaptive (maskable) crop
      {
        src: "/oware-logo/png/app-icon-1024.png",
        sizes: "1024x1024",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
