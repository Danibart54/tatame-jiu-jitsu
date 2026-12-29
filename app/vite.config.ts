import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * O núcleo (public/js: estado, dados, sincronização, regras e boneco) não entra no pacote: o site já o serve
 * como módulos ES, e o Prato, os testes e a curadoria usam os mesmos arquivos. Assim só existe um `estado`.
 */
const nucleo = (): Plugin => ({
  name: 'nucleo-do-tatame',
  enforce: 'pre',
  resolveId: (id) => (id.startsWith('@tatame/') ? { id, external: true } : null),
});

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [nucleo(), react(), tailwindcss()],
  build: {
    outDir: '../public/app',
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 400,
    rollupOptions: {
      input: 'src/entrada.tsx',
      output: {
        // Nomes fixos: cada versão do app é um pacote inteiro guardado pelo service worker (ADR 011).
        entryFileNames: 'app.js',
        chunkFileNames: '[name].js',
        assetFileNames: 'app[extname]',
        paths: (id: string) => id.replace('@tatame/', '../js/'),
      },
    },
  },
});
