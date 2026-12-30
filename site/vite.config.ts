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
        // La voix des mots aussi se charge au besoin, puis reste : 3 700 fichiers d'un coup, c'est trop pour une première visite.
        globIgnores: ['**/node_modules/**/*', '**/audio/e[34]-*.mp3', '**/contenu/voix/*', '**/contenu/sons-parcours/*'],
        runtimeCaching: [{
          // Le nom porte l'empreinte du contenu. Une correction donne une nouvelle URL.
          urlPattern: ({ url }) => url.pathname.includes('/contenu/sons-parcours/'),
          handler: 'CacheFirst',
          options: { cacheName: 'sons-parcours', expiration: { maxEntries: 80 } },
        }, {
          urlPattern: ({ url }) => url.pathname.includes('/contenu/voix/'),
          handler: 'CacheFirst',
          // Une prise corrigée arrive au bout de 60 jours. rangeRequests : Safari demande l'audio par morceaux.
          options: { cacheName: 'voix-mots', cacheableResponse: { statuses: [200] }, expiration: { maxAgeSeconds: 60 * 24 * 3600 }, rangeRequests: true },
        }],
        // questions.json dépasse la limite par défaut de 2 Mo : sans cela, le site ne se fabrique plus.
        maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
      },
      manifest: {
        name: 'JLPT', short_name: 'JLPT', description: 'Entraînement au JLPT', lang: 'fr', display: 'standalone',
        background_color: '#ffffff', theme_color: '#ffffff',
        icons: [192, 512].map((n) => ({ src: `icone-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
      },
    }),
  ],
})
