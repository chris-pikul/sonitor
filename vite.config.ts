import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Copied as-is and precached alongside the app (the manifest icons are added automatically).
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'],
      manifest: {
        // A fixed id keeps installed copies recognised as the same app if the
        // start URL ever changes.
        id: '/',
        start_url: '/',
        scope: '/',
        name: 'Sonitor',
        short_name: 'Sonitor',
        description:
          'A music theory workbench for songwriters and musicians: modes, progressions, reharmonization, chord shapes, a tuner, metronome and timing calculator.',
        lang: 'en',
        dir: 'ltr',
        display: 'standalone',
        orientation: 'any',
        categories: ['music', 'education', 'utilities'],
        background_color: '#0f0e0d',
        theme_color: '#0f0e0d',
        // Rendered from the SVGs by brand/render.mjs. PNGs come first for platforms that ignore SVG icons.
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
        // Shown in the richer install dialog on Android and desktop Chrome.
        screenshots: [
          {
            src: 'screenshot-wide.png',
            sizes: '1600x900',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Circle of fifths, a progression and the scale, with the keyboard below',
          },
          {
            src: 'screenshot-narrow.png',
            sizes: '390x844',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'The scale tool and keyboard on a phone',
          },
        ],
      },
      workbox: {
        // mp3 covers the instrument samples, so every sound works offline.
        globPatterns: ['**/*.{js,css,html,svg,woff2,mp3}'],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
