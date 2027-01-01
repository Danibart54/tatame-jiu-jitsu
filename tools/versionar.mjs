// Lista de arquivos e versão do service worker, feitas pelo programa: ninguém mais edita public/sw.js à mão.
// Uso: node tools/versionar.mjs          atualiza a lista e o selo da base
//      node tools/versionar.mjs --nova   também sobe o número da versão, que é para pessoas lerem. Quem avisa o app instalado é o resumo do conteúdo
//      node tools/versionar.mjs --conferir   só diz se está em dia
// Também escreve em cada página os pedidos adiantados, para o app abrir mais rápido.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PUBLIC = new URL('../public/', import.meta.url), SW = new URL('sw.js', PUBLIC);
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
    .filter((a) => /\.(html|webmanifest|css|js|json|woff2|svg|png|webp)$/.test(a) && a !== 'sw.js' && !/^(prato|jornada)\//.test(a) && !/^icons\/(apple|maskable)/.test(a) && a !== '404.html');
  return todos.sort((a, b) => a.localeCompare(b, 'en'));
}
export function montarLista(arquivos = arquivosDoApp()) {
  return GRUPOS.map(([nome, serve]) => {
    const itens = [...(nome === 'Página e aparência' ? ['./'] : []), ...arquivos.filter(serve)].map((a) => `'${a}',`), linhas = [''];
    for (const i of itens) { if (linhas.at(-1).length + i.length > 150) linhas.push(''); linhas[linhas.length - 1] += (linhas.at(-1) ? ' ' : '') + i; }
    return `  // ${nome}\n${linhas.map((l) => '  ' + l).join('\n')}`;
  }).join('\n');
}
/** Resumo do conteúdo, igual no Windows e no Linux. Mudou um arquivo, muda a versão, e o app instalado percebe. */
const textoDe = (a) => (/\.(png|webp|woff2)$/.test(a) ? readFileSync(new URL(a, PUBLIC)) : readFileSync(new URL(a, PUBLIC), 'utf8').replaceAll('\r', ''));
function resumoDe(arquivos) { const h = createHash('sha256'); for (const a of arquivos) h.update(`${a}\0`).update(textoDe(a)); return h.digest('hex').slice(0, 10); }
export function atualizar(sw, nova = false) {
  const base = resumoDe(arquivosDoApp());
  return sw.replace(/(const ARQUIVOS = \[\n)[\s\S]*?(\n\];)/, (_, a, b) => a + montarLista() + b)
    .replace(/'tatame-v(\d+)-[0-9a-f]+'/, (_, n) => `'tatame-v${+n + (nova ? 1 : 0)}-${base}'`);
}

/** Os apps em React (ADR 015) têm service worker próprio: os arquivos montados, mais o que eles usam de fora da pasta deles. */
export const APPS_REACT = ['prato', 'jornada'];
const DE_FORA = { prato: [], jornada: ['prato/data/alimentos.json', 'data/biblioteca.json', 'data/trilhas.json', 'data/lutas.json', 'data/novidades.json', 'data/posicoes.json'] };
export function arquivosDoReact(app) {
  const seus = readdirSync(new URL(`${app}/`, PUBLIC), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').replaceAll('//', '/')).map((p) => p.slice(p.lastIndexOf(`/public/${app}/`) + app.length + 9)).filter((a) => !/^sw\.js$|\.txt$/.test(a));
  const achados = new Set(['js/nucleo/firebase-config.js', 'js/nucleo/versao.js', ...DE_FORA[app]]), fila = seus.filter((a) => a.endsWith('.js')).map((a) => `${app}/${a}`), vistos = new Set();
  while (fila.length) {
    const a = fila.pop();
    if (vistos.has(a)) continue;
    vistos.add(a);
    if (!a.startsWith(`${app}/`)) achados.add(a);
    for (const m of readFileSync(new URL(a, PUBLIC), 'utf8').matchAll(/\b(?:import|from)\s*\(?\s*['"`]((?:\.{1,2}|\/js)\/[^'"`$]+)['"`]/g)) fila.push(new URL(m[1], `http://x/${a}`).pathname.slice(1));
  }
  return ['./', ...[...seus, ...[...achados].map((a) => `../${a}`)].sort((a, b) => a.localeCompare(b, 'en'))];
}
export function atualizarReact(sw, app) {
  const linhas = [''];
  for (const i of arquivosDoReact(app).map((a) => `'${a}',`)) { if (linhas.at(-1).length + i.length > 150) linhas.push(''); linhas[linhas.length - 1] += (linhas.at(-1) ? ' ' : '') + i; }
  // A versão é o resumo do conteúdo: qualquer arquivo diferente instala um pacote novo inteiro.
  const h = createHash('sha256'), texto = (a) => (/\.(png|woff2)$/.test(a) ? readFileSync(new URL(a, PUBLIC)) : readFileSync(new URL(a, PUBLIC), 'utf8').replaceAll('\r', ''));
  for (const a of arquivosDoReact(app).slice(1)) h.update(`${a}\0`).update(texto(a.startsWith('../') ? a.slice(3) : `${app}/${a}`));
  return sw.replace(/(const ARQUIVOS = \[\n)[\s\S]*?(\];)/, (_, a, b) => `${a}${linhas.map((l) => `  ${l}\n`).join('')}${b}`).replace(/const CACHE = '[^']*'/, `const CACHE = '${app}-${h.digest('hex').slice(0, 10)}'`);
}

/**
 * Pedidos adiantados: sem isto o navegador só descobre cada arquivo depois de ler o anterior, em quatro ou cinco idas à rede.
 * A lista sai dos imports de verdade e vai para dentro de cada página, entre os dois comentários.
 */
const DADOS = { '': ['data/biblioteca.json', 'data/trilhas.json', 'data/lutas.json', 'data/novidades.json', 'data/posicoes.json'], prato: ['prato/data/alimentos.json'],
  jornada: ['prato/data/alimentos.json', 'data/biblioteca.json', 'data/trilhas.json', 'data/lutas.json', 'data/novidades.json', 'data/posicoes.json'] };
const ENTRADA = { '': 'app/app.js', prato: 'prato/app.js', jornada: 'jornada/app.js' };
export const PAGINAS = Object.keys(ENTRADA);
export function modulosDe(app) {
  const vistos = new Set(), fila = [ENTRADA[app]];
  while (fila.length) {
    const a = fila.shift();
    if (vistos.has(a)) continue;
    vistos.add(a);
    for (const m of readFileSync(new URL(a, PUBLIC), 'utf8').matchAll(/\b(?:import|from)\s*["']((?:\.{1,2}|\/js)\/[^"']+\.js)["']/g)) fila.push(new URL(m[1], `http://x/${a}`).pathname.slice(1));
  }
  return [...vistos].slice(1);
}
export function atualizarPagina(html, app) {
  const linhas = [...DADOS[app].map((a) => `  <link rel="preload" href="/${a}" as="fetch" crossorigin>`), ...modulosDe(app).map((a) => `  <link rel="modulepreload" href="/${a}">`)];
  // Quem escuta a troca de versão abre antes do app (ADR 011). No Tatame, a página já o chama.
  if (app) linhas.push('  <script type="module" src="/js/nucleo/versao.js"></script>');
  const bloco = `  <!-- adiantar: feito por tools/versionar.mjs -->\n${linhas.join('\n')}\n  <!-- /adiantar -->\n`, limpo = html.replace(/  <!-- adiantar:[\s\S]*?<!-- \/adiantar -->\n/, '');
  return app ? limpo.replace(/  <script type="module"/, (s) => bloco + s) : limpo.replace('</head>', () => `${bloco}</head>`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const app of PAGINAS) {
    const url = new URL(app ? `${app}/index.html` : 'index.html', PUBLIC), a = readFileSync(url, 'utf8'), d = atualizarPagina(a, app);
    if (a === d) continue;
    if (process.argv.includes('--conferir')) { console.log(`${app || 'tatame'}/index.html desatualizado: rode node tools/versionar.mjs`); process.exit(1); }
    writeFileSync(url, d);
  }
  for (const app of APPS_REACT) {
    const url = new URL(`${app}/sw.js`, PUBLIC), a = readFileSync(url, 'utf8'), d = atualizarReact(a, app);
    if (a === d) continue;
    if (process.argv.includes('--conferir')) { console.log(`${app}/sw.js desatualizado: rode node tools/versionar.mjs`); process.exit(1); }
    writeFileSync(url, d);
  }
  const antes = readFileSync(SW, 'utf8'), depois = atualizar(antes, process.argv.includes('--nova'));
  if (process.argv.includes('--conferir')) { console.log(antes === depois ? 'sw.js em dia.' : 'sw.js desatualizado: rode node tools/versionar.mjs'); process.exit(antes === depois ? 0 : 1); }
  writeFileSync(SW, depois);
  console.log(`${/tatame-v[^']+/.exec(depois)[0]} · ${(depois.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].match(/'/g).length) / 2} arquivos`);
}
