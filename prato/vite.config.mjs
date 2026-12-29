// O Prato em React. O código fica em prato/src; o site publica o resultado, em public/prato.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/prato/',
  plugins: [react()],
  server: { fs: { allow: ['..'] } },
  build: {
    outDir: '../public/prato', emptyOutDir: true, target: ['es2022', 'safari16.4'], modulePreload: { polyfill: false }, assetsInlineLimit: 0,
    // Nomes fixos: o service worker lista cada arquivo, e o Git mostra a mudança em vez de um arquivo novo por versão.
    rollupOptions: { output: { entryFileNames: 'app.js', chunkFileNames: '[name].js', assetFileNames: '[name][extname]' } },
  },
});
