/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // PWA (SPEC 2): bisa "Tambahkan ke layar utama". Bukan mode offline: data selalu
    // dari Supabase; service worker hanya menyimpan berkas aplikasi supaya cepat dibuka.
    VitePWA({
      // Versi baru tidak memuat ulang halaman sendiri (nota yang sedang diketik bisa hilang);
      // pengguna mengetuk "Muat ulang" di PembaruanAplikasi.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['logo-reyoxa.png', 'favicon-64.png', 'apple-touch-icon.png'],
      includeManifestIcons: false,
      manifest: {
        name: 'Reyoxa Logam',
        short_name: 'Reyoxa',
        description: 'Jual beli rongsok logam: nota, stok, audit, buku besar, dan laporan',
        lang: 'id',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        // Latar layar pembuka terang, sama dengan layar masuk (tidak kontras hitam → putih)
        background_color: '#F5F4F1',
        theme_color: '#0B0B0B',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Semua berkas aplikasi (termasuk modul PDF & font) supaya versi yang sedang dipakai
        // tetap lengkap sampai pengguna memuat ulang. Pustaka opsional jsPDF yang tidak dipakai
        // (html2canvas, dompurify, canvg) tidak ikut.
        globPatterns: ['**/*.{js,css,html,ttf}'],
        globIgnores: ['**/html2canvas-*.js', '**/purify.es-*.js', '**/index.es-*.js'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  server: { port: 5173 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
