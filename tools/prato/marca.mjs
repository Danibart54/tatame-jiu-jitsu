// Impressão digital do código do Prato. Vai para prato/montagem.json; se não bater, alguém mudou o código e esqueceu de montar.
// Assim o GitHub confere a montagem sem precisar instalar o React.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = new URL('../../', import.meta.url);
const pasta = (p) => readdirSync(new URL(p, RAIZ), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').replace(fileURLToPath(RAIZ).replaceAll('\\', '/'), ''));
export function marcaDoCodigo() {
  const h = createHash('sha256'), comuns = ['limpar', 'datas', 'pacote', 'armazenamento', 'tema'].map((n) => `public/js/nucleo/${n}.js`);
  for (const a of [...pasta('prato/src/'), ...pasta('prato/public/'), ...comuns, 'prato/index.html', 'prato/vite.config.mjs', 'prato/tsconfig.json', 'prato/package-lock.json'].sort()) {
    const b = readFileSync(new URL(a, RAIZ));
    h.update(a).update(/\.(woff2|png)$/.test(a) ? b : b.toString('utf8').replaceAll('\r', ''));
  }
  return h.digest('hex').slice(0, 16);
}
