// Lista de arquivos e versão do service worker, feitas pelo programa: ninguém mais edita public/sw.js à mão.
// Uso: node tools/versionar.mjs          atualiza a lista e o selo da base
//      node tools/versionar.mjs --nova   também sobe o número da versão (uma vez por publicação)
//      node tools/versionar.mjs --conferir   só diz se está em dia
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PUBLIC = new URL('../public/', import.meta.url), SW = new URL('sw.js', PUBLIC);
const GRUPOS = [
  ['Página e aparência', (a) => !/^(js|data)\//.test(a)],
  ['Núcleo', (a) => a === 'js/app.js' || a.startsWith('js/nucleo/')],
  ['Regras de treino e estudo', (a) => a.startsWith('js/regras/')],
  ['Jogos e boneco', (a) => a.startsWith('js/jogos/')],
  ['Telas', (a) => a.startsWith('js/telas/')],
  ['Dados', (a) => a.startsWith('data/')],
];

export function arquivosDoApp() {
  const todos = readdirSync(PUBLIC, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').replaceAll('//', '/')).map((p) => p.slice(p.lastIndexOf('/public/') + 8))
    .filter((a) => /\.(html|webmanifest|css|js|json|woff2|svg|png|webp)$/.test(a) && a !== 'sw.js' && !/^icons\/(apple|maskable)/.test(a) && a !== '404.html');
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const antes = readFileSync(SW, 'utf8'), depois = atualizar(antes, process.argv.includes('--nova'));
  if (process.argv.includes('--conferir')) { console.log(antes === depois ? 'sw.js em dia.' : 'sw.js desatualizado: rode node tools/versionar.mjs'); process.exit(antes === depois ? 0 : 1); }
  writeFileSync(SW, depois);
  console.log(`${/tatame-v[^']+/.exec(depois)[0]} · ${(depois.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].match(/'/g).length) / 2} arquivos`);
}
