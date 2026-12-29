// Os apps em React do site: o Prato e a Jornada (o painel que junta os dois). O código fica em prato/ e jornada/;
// o site publica o resultado, em public/prato e public/jornada. Escolha com --mode prato ou --mode jornada.
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), TATAME = `${RAIZ}public/js/`, MODULOS = `${RAIZ}prato/node_modules/`;
/** A Jornada usa o código do Tatame como ele está no site, sem copiar: mudou lá, muda aqui, sem montar de novo. */
const tatameDeFora = { name: 'tatame-de-fora', enforce: 'pre', resolveId(origem, de) {
  if (!de || !origem.startsWith('.')) return null;
  const alvo = resolve(dirname(de), origem).replaceAll('\\', '/');
  return alvo.startsWith(TATAME) ? { id: `/js/${alvo.slice(TATAME.length)}`, external: 'absolute' } : null;
} };

export default defineConfig(({ mode, command }) => {
  const app = mode === 'jornada' ? 'jornada' : 'prato';
  return {
    root: `${RAIZ}${app}`, base: `/${app}/`, mode: command === 'build' ? 'production' : 'development',
    plugins: [react(), ...(app === 'jornada' && command === 'build' ? [tatameDeFora] : [])],
    resolve: { alias: { react: `${MODULOS}react`, 'react-dom': `${MODULOS}react-dom` } },
    server: { fs: { allow: [RAIZ] } },
    build: {
      outDir: `${RAIZ}public/${app}`, emptyOutDir: true, target: ['es2022', 'safari16.4'], modulePreload: { polyfill: false }, assetsInlineLimit: 0,
      // Nomes fixos: o service worker lista cada arquivo, e o Git mostra a mudança em vez de um arquivo novo por versão.
      rollupOptions: { output: { entryFileNames: 'app.js', chunkFileNames: '[name].js', assetFileNames: '[name][extname]' } },
    },
  };
});
