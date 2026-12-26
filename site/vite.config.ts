import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages sert le site sous /nom-du-depot/ : l'action de mise en ligne fournit CHEMIN_SITE.
export default defineConfig({
  base: process.env.CHEMIN_SITE ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,json,mp3,png,webp,svg,woff2}'],
        // Les dialogues des examens blancs se chargent au moment de passer l'écoute.
        globIgnores: ['**/node_modules/**/*', '**/audio/e[34]-*.mp3'],
        // questions.json dépasse la limite par défaut de 2 Mo : sans cela, le site ne se fabrique plus.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      manifest: {
        name: 'JLPT', short_name: 'JLPT', description: 'Entraînement au JLPT', lang: 'fr', display: 'standalone',
        background_color: '#ffffff', theme_color: '#ffffff',
        icons: [192, 512].map((n) => ({ src: `icone-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
      },
    }),
  ],
})
