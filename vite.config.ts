import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// Build monolithique : Vite produit des fichiers statiques servis par Symfony (même origine).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: false,
  // Les URLs des polices et des fichiers CSS pointent vers /build/ (servi par Symfony).
  base: '/build/',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./assets', import.meta.url)) },
  },
  build: {
    outDir: 'public/build',
    emptyOutDir: true,
    rollupOptions: {
      input: 'assets/app/main.tsx',
      output: {
        entryFileNames: 'app.js',
        assetFileNames: 'app[extname]',
      },
    },
  },
  server: {
    // Développement : l'API Symfony tourne sur le port 8000 (symfony serve ou FrankenPHP).
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['assets/test/setup.ts'],
  },
});
