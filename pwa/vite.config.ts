/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

/**
 * Release channel. GitHub Pages serves master at the site root and staging under /staging/
 * (one Pages site per repo). VITE_CHANNEL=staging marks the staging build.
 */
const STAGING = process.env.VITE_CHANNEL === 'staging';

export default defineConfig({
  // Relative base so the build works from any sub-path (GitHub Pages, Capacitor).
  base: './',
  plugins: [
    react(),
    VitePWA({
      // A new version waits until the user taps "Update" (never reloads mid-prayer).
      registerType: 'prompt',
      injectRegister: false, // registered from src/ui/PwaPrompts.tsx (useRegisterSW)
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        id: './',
        // Distinct names so a phone with both installed can tell them apart.
        name: STAGING ? 'Oraciones Católicas (staging)' : 'Oraciones Católicas',
        short_name: STAGING ? 'Oraciones β' : 'Oraciones',
        description: 'Santo Rosario, Novena de Aguinaldos y oraciones sencillas para hablar con Dios. Gratis y sin conexión.',
        lang: 'es',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#eceef7',
        theme_color: '#3f51b5',
        categories: ['lifestyle', 'books', 'education'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything is static: precache it all so every prayer works offline from the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        navigateFallback: 'index.html',
        // Standalone pages keep their own HTML instead of falling back to the app shell.
        // The production worker's scope covers the whole site, so it must also leave /staging/ alone.
        navigateFallbackDenylist: STAGING ? [/privacy\.html$/] : [/privacy\.html$/, /\/staging\//],
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
    alias: { 'virtual:pwa-register/react': fileURLToPath(new URL('./src/test/pwa-register-stub.ts', import.meta.url)) },
  },
});
