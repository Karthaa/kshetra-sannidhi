import path from "node:path";
import type { NextConfig } from "next";

// The calendar engine lives in packages/panchangam, outside this app, so the build looks from the
// repository root. The engine's own import of the astronomy library resolves to this app's copy
// (the alias is relative to this app's folder), so packages/panchangam needs no install of its own.
const repoRoot = path.join(__dirname, "..", "..");

// What the reader's browser may load. The site's own files, photographs from Wikimedia Commons,
// map tiles from OpenStreetMap and, when a reader presses play, a YouTube player; nothing else. Inline scripts are allowed because the framework
// writes them into every page; a stricter, per-request policy is a later step.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://upload.wikimedia.org https://tile.openstreetmap.org",
  "font-src 'self'",
  "connect-src 'self'",
  // A video an editor approved is played only when the reader asks, from YouTube's no-cookie address.
  "frame-src https://www.youtube-nocookie.com",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites learn only that a reader came from this site, never which page.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The site may not be shown inside another site's frame.
  { key: "X-Frame-Options", value: "DENY" },
  // Position is used only by the map's "near me", on the reader's request. The rest is never used.
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // The development server needs looser rules for live reload, so the policy applies to built sites only.
  ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: contentSecurityPolicy }] : []),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Off on purpose: with it on, an unknown record address is answered with a
  // 200 shell before the lookup finishes. Off, it gets a real 404.
  partialPrefetching: false,
  outputFileTracingRoot: repoRoot,
  // The saved copy of the database, read when the site runs without it (KS_SNAPSHOT=replay).
  outputFileTracingIncludes: { "/**": ["./snapshot/data.json"] },
  turbopack: {
    root: repoRoot,
    resolveAlias: {
      "astronomy-engine": "./node_modules/astronomy-engine",
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
