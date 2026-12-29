// Impressão digital do código do Prato e da Jornada. Vai para montagem.json; se não bater, alguém mudou o código e esqueceu de montar.
// Assim o GitHub confere a montagem sem precisar instalar o React.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = new URL('../../', import.meta.url), CAMINHO = fileURLToPath(RAIZ).replaceAll('\\', '/');
export const APPS = ['prato', 'jornada'];
const pasta = (p) => (existsSync(new URL(p, RAIZ)) ? readdirSync(new URL(p, RAIZ), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').replaceAll('//', '/').replace(CAMINHO, '')) : []);
export function marcaDoCodigo(app = 'prato') {
  const h = createHash('sha256');
  // O Prato leva dentro dele cinco módulos do Tatame. A Jornada usa os do site, então só depende do código do Prato.
  const juntos = app === 'prato' ? ['limpar', 'datas', 'pacote', 'armazenamento', 'tema'].map((n) => `public/js/nucleo/${n}.js`) : pasta('prato/src/').filter((a) => !/\.css$|\/telas\/|main\.tsx$/.test(a));
  for (const a of [...pasta(`${app}/src/`), ...pasta(`${app}/public/`), ...juntos, `${app}/index.html`, `${app}/tsconfig.json`, 'prato/vite.config.mjs', 'prato/package-lock.json'].sort()) {
    const b = readFileSync(new URL(a, RAIZ));
    h.update(a).update(/\.(woff2|png)$/.test(a) ? b : b.toString('utf8').replaceAll('\r', ''));
  }
  return h.digest('hex').slice(0, 16);
}
