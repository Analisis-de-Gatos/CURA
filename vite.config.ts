import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Rutas relativas: funciona en GitHub Pages (subcarpeta) y abriendo el build localmente.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icono.svg'],
      manifest: {
        name: 'Del cajón al dato abierto',
        short_name: 'Cajón abierto',
        description: 'Registra fichas y fotos de piezas de museo y prepáralas para Wikimedia, Wikidata y GBIF, incluso sin conexión.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#F7F4EC',
        theme_color: '#142D35',
        icons: [{ src: 'icono.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  test: {
    // Las pruebas existentes son de Node (esquemas, exportación, base de datos simulada).
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
