import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  server: {
    proxy: {
      // server/ (Express API) must be running separately on :4000 — see CLAUDE.md.
      '/api': 'http://localhost:4000',
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'favicon.png'],
      manifest: {
        id: '/',
        name: 'AD Bites',
        short_name: 'AD Bites',
        description:
          'Discover affordable restaurants near NYU Abu Dhabi, with shuttle directions, must-try dishes, and community tips.',
        lang: 'en',
        // NYU violet. Keep in sync with index.html's theme-color meta tag.
        theme_color: '#57068c',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        categories: ['food', 'lifestyle', 'travel'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell: everything the build emits, including the Figtree font files and flag SVGs,
        // so the app opens offline.
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,ico,webmanifest}'],
        // Client-side routes (/explore, /restaurants/3, …) open offline via index.html — but never
        // swallow API calls.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Restaurant data, shuttle timetable and tags: always try the network first (fresh data),
            // fall back to the last copy when offline or on a very slow connection. Personal or
            // admin endpoints (/restaurants/mine, /admin, /auth) are deliberately not cached.
            urlPattern: ({ url, request, sameOrigin }) =>
              request.method === 'GET' &&
              sameOrigin &&
              /^\/api\/(restaurants(\/\d+|\/cuisines)?|shuttles|phrases)$/.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'ad-bites-data',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Map tiles you've already looked at stay visible offline. The TileLayers request them
            // with CORS (crossOrigin) so these are normal, size-accountable responses.
            urlPattern: /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Street_Map\/MapServer\/tile\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles',
              expiration: { maxEntries: 400, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      devOptions: {
        // Lets the service worker be exercised with `npm run dev` too, not just previews/builds.
        enabled: true,
      },
    }),
  ],
})
