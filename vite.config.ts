import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// Build monolithique : Vite produit des fichiers statiques servis par Symfony (même origine).
// Développement (`make dev-front`) : serveur Vite avec rechargement à chaud, à la racine ; l'API part vers Symfony.
export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
  publicDir: false,
  // Les URLs des polices et des fichiers CSS pointent vers /build/ (servi par Symfony) en production seulement.
  base: command === 'serve' ? '/' : '/build/',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./assets', import.meta.url)) },
  },
  build: {
    outDir: 'public/build',
    emptyOutDir: true,
    // Les polices ne sont jamais intégrées en data: (la CSP interdit font-src data:).
    assetsInlineLimit: (file: string, content: Uint8Array) => !/\.woff2?$/.test(file) && content.length < 4096,
    rollupOptions: {
      input: 'assets/app/main.tsx',
      output: {
        entryFileNames: 'app.js',
        // CSS à nom fixe ; chaque polices/image a un nom distinct (évite les collisions app.woff2).
        assetFileNames: (info) => (info.name?.endsWith('.css') ? 'app.css' : 'assets/[name]-[hash][extname]'),
      },
    },
  },
  server: {
    port: 5173,
    // Backend Symfony (PHP) : 127.0.0.1:8000 par défaut, sinon la variable API_TARGET (ex. http://127.0.0.1:8001).
    proxy: { '/api': process.env.API_TARGET ?? 'http://127.0.0.1:8000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['assets/test/setup.ts'],
  },
}));
