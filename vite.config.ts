import { createHash } from "node:crypto";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

/**
 * Admin passcode: write it as plain text in .env as ADMIN_PASSCODE. It is hashed here,
 * at build time, so only its SHA-256 is shipped in the site's JavaScript.
 */
function passcodeHash(mode: string): string {
  const env = loadEnv(mode, process.cwd(), "");
  const raw = (env.ADMIN_PASSCODE || "").trim();
  if (!raw) return "";
  return /^[0-9a-f]{64}$/i.test(raw) ? raw.toLowerCase() : createHash("sha256").update(raw).digest("hex");
}

/**
 * imgbb API key for the Vault's hosted (encrypted) images. Unlike the admin passcode this is a
 * **plain secret** — the site is client-only, so the key is embedded in the JavaScript bundle and
 * anyone can read it. Use a key you can rotate, and treat its quota as yours.
 */
function imgbbKey(mode: string): string {
  const env = loadEnv(mode, process.cwd(), "");
  return (env.IMB_API || env.VITE_IMGBB_KEY || "").trim();
}

export default defineConfig(({ mode }) => ({
  define: {
    __ADMIN_HASH__: JSON.stringify(passcodeHash(mode)),
    __IMGBB_KEY__: JSON.stringify(imgbbKey(mode)),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["kept-favicon.svg", "kept-apple-touch-icon.png"],
      manifest: {
        id: "/",
        name: "Kept",
        short_name: "Kept",
        description: "The code you keep rewriting, found in a keystroke.",
        theme_color: "#100e0b",
        background_color: "#100e0b",
        display: "standalone",
        orientation: "any",
        start_url: "/",
        scope: "/",
        categories: ["developer", "productivity"],
        share_target: { action: "/new", method: "GET", params: { title: "title", text: "text", url: "url" } } as never,
        icons: [
          { src: "kept-icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "kept-icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "kept-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "kept-favicon.svg", sizes: "any", type: "image/svg+xml" },
        ],
        shortcuts: [
          { name: "New snippet", url: "/new", icons: [{ src: "kept-icon-192.png", sizes: "192x192" }] },
          { name: "Favorites", url: "/favorites", icons: [{ src: "kept-icon-192.png", sizes: "192x192" }] },
        ],
      },
      workbox: {
        // Drop every cache from older builds and take over open tabs at once,
        // so phones that installed the old app switch to this version.
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        importScripts: ["sw-migrate.js"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/__\//],
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
      },
    }),
  ],
}));
