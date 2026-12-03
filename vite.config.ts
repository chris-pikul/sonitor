import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        // A fixed id keeps installed copies recognised as the same app if the
        // start URL ever changes.
        id: '/',
        start_url: '/',
        scope: '/',
        name: 'Sonitor',
        short_name: 'Sonitor',
        description: 'Songwriter and musician toolkit for music theory work.',
        display: 'standalone',
        background_color: '#0f0e0d',
        theme_color: '#0f0e0d',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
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
