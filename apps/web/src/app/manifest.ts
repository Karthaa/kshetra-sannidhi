import type { MetadataRoute } from "next";
import { en } from "@/i18n/en";

/**
 * /manifest.webmanifest: lets a phone add the site to its home screen.
 * The icons are the compact cut of the brand mark, rendered by scripts/make-icons.mjs.
 * Nothing is cached for offline use yet, so an installed copy always shows what the site shows.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: en.brand.name,
    description: en.home.lead,
    // The bare address sends each reader to their own language.
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8f5ee",
    theme_color: "#f8f5ee",
    lang: "en",
    dir: "ltr",
    categories: ["education", "reference"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
