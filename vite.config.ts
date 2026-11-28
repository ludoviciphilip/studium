import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// base relativo: o build funciona em qualquer subpasta (GitHub Pages, servidor local, arquivo zip).
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // registrado à mão em main.tsx: só no navegador, nunca no app desktop
      injectRegister: null,
      includeAssets: ["icone.svg", "og.png", "sitemap.xml"],
      manifest: {
        name: "Studium — sua universidade aberta",
        short_name: "Studium",
        description: "Sua universidade aberta: os cursos do MIT OpenCourseWare com progresso, trilhas e anotações.",
        lang: "pt-BR",
        categories: ["education", "productivity"],
        theme_color: "#1d1a16",
        background_color: "#f6f1e7",
        display: "standalone",
        start_url: ".",
        icons: [
          { src: "icone.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "icone-192.png", sizes: "192x192", type: "image/png" },
          { src: "icone-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        navigateFallbackDenylist: [/^\/data\//],
        runtimeCaching: [
          {
            // catálogo e cursos: usa o que tem em cache e atualiza por trás
            urlPattern: ({ url }) => url.pathname.includes("/data/"),
            handler: "StaleWhileRevalidate",
            options: { cacheName: "dados-ocw", expiration: { maxEntries: 400 } }
          },
          {
            urlPattern: ({ url }) => url.hostname === "ocw.mit.edu" && /\.(jpe?g|png|webp)$/i.test(url.pathname),
            handler: "CacheFirst",
            options: { cacheName: "capas", expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 60 } }
          },
          {
            urlPattern: ({ url }) => url.hostname.endsWith("fonts.googleapis.com") || url.hostname.endsWith("fonts.gstatic.com"),
            handler: "CacheFirst",
            options: { cacheName: "fontes", expiration: { maxEntries: 30 } }
          }
        ]
      }
    })
  ]
});
