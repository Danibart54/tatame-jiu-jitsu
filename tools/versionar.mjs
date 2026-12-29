// Lista de arquivos e versão do service worker, feitas pelo programa: ninguém mais edita public/sw.js à mão.
// Uso: node tools/versionar.mjs          atualiza a lista e o selo da base
//      node tools/versionar.mjs --nova   também sobe o número da versão (uma vez por publicação)
//      node tools/versionar.mjs --conferir   só diz se está em dia
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PUBLIC = new URL('../public/', import.meta.url), SW = new URL('sw.js', PUBLIC);
// public/css e as letras antigas são só do Prato, que tem o service worker dele.
const SO_PRATO = ['fonts/dm-sans.woff2', 'fonts/fraunces.woff2', 'fonts/permanent-marker.woff2'];
const GRUPOS = [
  ['Página e aparência', (a) => !/^(app|js|data)\//.test(a)],
  ['Núcleo', (a) => a.startsWith('js/nucleo/')],
  ['Regras de treino e estudo', (a) => a.startsWith('js/regras/')],
  ['Jogos e boneco', (a) => a.startsWith('js/jogos/')],
  ['Interface montada (fontes em app/)', (a) => a.startsWith('app/')],
  ['Dados', (a) => a.startsWith('data/')],
];

export function arquivosDoApp() {
  const todos = readdirSync(PUBLIC, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').replaceAll('//', '/')).map((p) => p.slice(p.lastIndexOf('/public/') + 8))
    .filter((a) => /\.(html|webmanifest|css|js|json|woff2|svg|png|webp)$/.test(a) && a !== 'sw.js' && !/^(prato|css)\//.test(a) && !SO_PRATO.includes(a) && !/^icons\/(apple|maskable)/.test(a) && a !== '404.html');
  return todos.sort((a, b) => a.localeCompare(b, 'en'));
}
export function montarLista(arquivos = arquivosDoApp()) {
  return GRUPOS.map(([nome, serve]) => {
    const itens = [...(nome === 'Página e aparência' ? ['./'] : []), ...arquivos.filter(serve)].map((a) => `'${a}',`), linhas = [''];
    for (const i of itens) { if (linhas.at(-1).length + i.length > 150) linhas.push(''); linhas[linhas.length - 1] += (linhas.at(-1) ? ' ' : '') + i; }
    return `  // ${nome}\n${linhas.map((l) => '  ' + l).join('\n')}`;
  }).join('\n');
}
export function atualizar(sw, nova = false) {
  const base = JSON.parse(readFileSync(new URL('data/biblioteca.json', PUBLIC), 'utf8')).versao;
  return sw.replace(/(const ARQUIVOS = \[\n)[\s\S]*?(\n\];)/, (_, a, b) => a + montarLista() + b)
    .replace(/'tatame-v(\d+)-[0-9a-f]+'/, (_, n) => `'tatame-v${+n + (nova ? 1 : 0)}-${base}'`);
}

/** O Prato tem service worker próprio: os arquivos dele mais os do Tatame que ele usa, achados pelos imports. */
const SW_PRATO = new URL('prato/sw.js', PUBLIC);
export function arquivosDoPrato() {
  const seus = readdirSync(new URL('prato/', PUBLIC), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').replaceAll('//', '/')).map((p) => p.slice(p.lastIndexOf('/prato/') + 7)).filter((a) => a !== 'sw.js');
  const achados = new Set(['../css/app.css', '../css/componentes.css', '../fonts/dm-sans.woff2', '../fonts/fraunces.woff2', '../fonts/permanent-marker.woff2']), fila = seus.filter((a) => a.endsWith('.js')).map((a) => `prato/${a}`), vistos = new Set();
  while (fila.length) {
    const a = fila.pop();
    if (vistos.has(a)) continue;
    vistos.add(a);
    if (!a.startsWith('prato/')) achados.add(`../${a}`);
    for (const m of readFileSync(new URL(a, PUBLIC), 'utf8').matchAll(/(?:import|from)\s*\(?\s*'(\.{1,2}\/[^']+)'/g)) fila.push(new URL(m[1], `http://x/${a}`).pathname.slice(1));
  }
  return ['./', ...[...seus, ...achados].sort((a, b) => a.localeCompare(b, 'en'))];
}
export function atualizarPrato(sw) {
  const linhas = [''];
  for (const i of arquivosDoPrato().map((a) => `'${a}',`)) { if (linhas.at(-1).length + i.length > 150) linhas.push(''); linhas[linhas.length - 1] += (linhas.at(-1) ? ' ' : '') + i; }
  return sw.replace(/(const ARQUIVOS = \[\n)[\s\S]*?(\];)/, (_, a, b) => `${a}${linhas.map((l) => `  ${l}\n`).join('')}${b}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pratoAntes = readFileSync(SW_PRATO, 'utf8'), pratoDepois = atualizarPrato(pratoAntes);
  if (process.argv.includes('--conferir') && pratoAntes !== pratoDepois) { console.log('prato/sw.js desatualizado: rode node tools/versionar.mjs'); process.exit(1); }
  if (pratoAntes !== pratoDepois) writeFileSync(SW_PRATO, pratoDepois);
  const antes = readFileSync(SW, 'utf8'), depois = atualizar(antes, process.argv.includes('--nova'));
  if (process.argv.includes('--conferir')) { console.log(antes === depois ? 'sw.js em dia.' : 'sw.js desatualizado: rode node tools/versionar.mjs'); process.exit(antes === depois ? 0 : 1); }
  writeFileSync(SW, depois);
  console.log(`${/tatame-v[^']+/.exec(depois)[0]} · ${(depois.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].match(/'/g).length) / 2} arquivos`);
}
