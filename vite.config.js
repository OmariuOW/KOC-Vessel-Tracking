import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/koc/kocvesseltracking/",
  build: {
    outDir: "koc/kocvesseltracking",
  },
  plugins: [
    react(),
    VitePWA({
      base: "/koc/kocvesseltracking/",
      scope: "/koc/kocvesseltracking/",
      registerType: "autoUpdate",
      includeAssets: [
        "KOC.png",
        "apple-touch-icon.png",
        "koc-192x192.png",
        "koc-512x512.png",
      ],
      manifest: {
        id: "/koc/kocvesseltracking/",
        name: "KOC Marine Tracker",
        short_name: "KOC Marine",
        description: "KOC Marine Tracker with live vessel map and history.",
        theme_color: "#0b1f3a",
        background_color: "#eff4fb",
        display: "standalone",
        orientation: "portrait",
        scope: "/koc/kocvesseltracking/",
        start_url: "/koc/kocvesseltracking/",
        icons: [
          {
            src: "koc-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "koc-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "koc-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico,json,ttf,woff,woff2}"],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: "/koc/kocvesseltracking/index.html",
        navigateFallbackDenylist: [
          /^\/koc\/kocvesseltracking\/assets\/.*/i,
          /^\/koc\/kocvesseltracking\/(sw\.js|workbox-.*\.js)$/i,
          /^\/api\/.*/i,
        ],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/services\.arcgisonline\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "arcgis-basemap-tiles",
              expiration: {
                maxEntries: 800,
                maxAgeSeconds: 60 * 60 * 24 * 14,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/basemaps-api\.arcgis\.com\/.*/i,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "arcgis-basemap-api",
              expiration: {
                maxEntries: 300,
                maxAgeSeconds: 60 * 60 * 24 * 14,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/static\.arcgis\.com\/.*/i,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "arcgis-static-assets",
              expiration: {
                maxEntries: 300,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/www\.arcgis\.com\/.*/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "arcgis-rest",
              networkTimeoutSeconds: 10,
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 3,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
        type: "module",
      },
    }),
  ],
});
