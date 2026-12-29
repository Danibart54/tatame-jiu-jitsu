// Checagens do "esqueleto" do app, sem navegador e sem dependência: node tools/checar-app.mjs
// 1. Contraste AA (WCAG 2.2) calculado das cores dos dois apps (app/src/estilo/tema.css e public/css/app.css), nos temas claro e escuro,
//    para os pares de design/tokens.md (texto 4,5:1; borda/indicador que informa 3:1).
// 2. Os dois blocos do tema escuro (automático e escolhido) são iguais.
// 3. Todo item da lista ARQUIVOS de public/sw.js existe, e todo JS/CSS/dado de public/ está na lista.
// Sai com código 1 se algo falhar. Avisos não falham.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(RAIZ, 'public');
const falhas = [];
const avisos = [];
const ok = (msg) => console.log('  ✓ ' + msg);

// ---------- leitura das variáveis do CSS ----------
let semComentarios = '';

/** Corpo do primeiro bloco `{ ... }` depois do seletor (os blocos de tema não têm chaves dentro). */
function bloco(seletorRegex) {
  const m = seletorRegex.exec(semComentarios);
  if (!m) return null;
  const ini = semComentarios.indexOf('{', m.index + m[0].length - 1) + 1;
  return semComentarios.slice(ini, semComentarios.indexOf('}', ini));
}
function variaveis(corpo) {
  const r = new Map();
  for (const d of (corpo ?? '').split(';')) {
    const m = /^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(d);
    if (m) r.set(m[1], m[2].replace(/\s+/g, ' '));
  }
  return r;
}

// ---------- contraste ----------
function resolver(tema, valor, prof = 0) {
  const m = /^var\((--[\w-]+)\)$/.exec(valor ?? '');
  if (m && prof < 10) return resolver(tema, tema.get(m[1]), prof + 1);
  return valor;
}
function rgb(hex) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const lum = ([r, g, b]) => {
  const c = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
};
export function contraste(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// Pares de design/tokens.md (seção 1.4). `ou`: contorno que garante o contraste quando a cor sozinha não basta.
const TEXTO = 4.5, NAO_TEXTO = 3;
const PARES = [
  ['texto / fundo', '--texto', '--fundo', TEXTO],
  ['texto / superfície', '--texto', '--superficie', TEXTO],
  ['texto / ficha', '--texto', '--superficie-2', TEXTO],
  ['texto / explicação', '--texto', '--sol-suave', TEXTO],
  ['apoio / fundo', '--texto-2', '--fundo', TEXTO],
  ['apoio / superfície', '--texto-2', '--superficie', TEXTO],
  ['apoio / ficha', '--texto-2', '--superficie-2', TEXTO],
  ['apoio / painel de revisões', '--texto-2', '--coral-suave', TEXTO],
  ['link / fundo', '--primaria-texto', '--fundo', TEXTO],
  ['link / superfície', '--primaria-texto', '--superficie', TEXTO],
  ['link / ficha', '--primaria-texto', '--superficie-2', TEXTO],
  ['número das revisões / painel', '--coral-texto', '--coral-suave', TEXTO],
  ['acerto / fundo de acerto', '--certo', '--certo-suave', TEXTO],
  ['"Certo" / explicação', '--certo', '--sol-suave', TEXTO],
  ['"Não foi dessa vez" / explicação', '--erro', '--sol-suave', TEXTO],
  ['erro / fundo de erro', '--erro', '--erro-suave', TEXTO],
  ['letra da alternativa certa', '--certo', '--superficie', TEXTO],
  ['letra da alternativa errada', '--erro', '--superficie', TEXTO],
  ['texto do botão principal', '--sobre-primaria', '--primaria', TEXTO],
  ['texto da faixa de dias', '--sobre-sol', '--sol', TEXTO],
  ['apoio sobre a faixa de dias', '--sobre-sol-2', '--sol', TEXTO],
  ['etiqueta "Obrigatória"', '--tag-texto', '--tag-fundo', TEXTO],
  ['branco sobre a fita', '--sobre-fita', '--fita', TEXTO],
  ['texto da placa', '--sobre-placa', '--placa', TEXTO],
  ['aba ativa (texto)', '--sobre-aba-ativa', '--aba-ativa', TEXTO],
  ['borda de campo / superfície', '--borda-campo', '--superficie', NAO_TEXTO],
  ['borda de campo / fundo', '--borda-campo', '--fundo', NAO_TEXTO],
  ['borda de campo / ficha', '--borda-campo', '--superficie-2', NAO_TEXTO],
  ['linha / superfície', '--primaria-linha', '--superficie', NAO_TEXTO],
  ['barra cheia / trilho', '--primaria-linha', '--superficie-2', NAO_TEXTO],
  ['aba ativa / barra de abas', '--aba-ativa', '--superficie', NAO_TEXTO],
  ['botão principal / fundo', '--primaria', '--fundo', NAO_TEXTO, '--primaria-contorno'],
  ['ponta / fundo', '--fita', '--fundo', NAO_TEXTO, '--fita-contorno'],
  ['ponta / ficha', '--fita', '--superficie-2', NAO_TEXTO, '--fita-contorno'],
  ['anel de foco / fundo', '--foco', '--fundo', NAO_TEXTO],
  ['anel de foco / superfície', '--foco', '--superficie', NAO_TEXTO],
  ['borda de campo / aviso (Ajustes)', '--borda-campo', '--sol-suave', NAO_TEXTO],
  ['barra de tamanho em aviso / trilho', '--erro', '--superficie-2', NAO_TEXTO],
  ['link / aviso', '--primaria-texto', '--sol-suave', TEXTO],
];


/** O Tatame usa app/src/estilo/tema.css; o Prato, public/css/app.css. Os nomes das variáveis são os mesmos. */
for (const [nomeApp, arquivo] of [['Tatame', '../app/src/estilo/tema.css'], ['Prato', 'css/app.css']]) {
console.log(`\n${nomeApp}`);
semComentarios = readFileSync(join(PUBLIC, arquivo), 'utf8').replace(/^\uFEFF/, '').replace(/\/\*[\s\S]*?\*\//g, '');
const raiz = variaveis(bloco(/:root\s*\{/));
const escuroAuto = variaveis(bloco(/:root:not\(\[data-tema="claro"\]\)\s*\{/));
const escuroEscolhido = variaveis(bloco(/:root\[data-tema="escuro"\]\s*\{/));

console.log('Tema escuro: automático = escolhido');
if (!escuroAuto.size || !escuroEscolhido.size) falhas.push(`não achei os dois blocos do tema escuro em ${arquivo}`);
else {
  const nomes = new Set([...escuroAuto.keys(), ...escuroEscolhido.keys()]);
  const dif = [...nomes].filter((n) => escuroAuto.get(n) !== escuroEscolhido.get(n));
  if (dif.length) falhas.push(`tema escuro: os blocos automático e escolhido diferem em ${dif.map((n) => `${n} (${escuroAuto.get(n) ?? 'falta'} x ${escuroEscolhido.get(n) ?? 'falta'})`).join(', ')}`);
  else ok(`os dois blocos têm as mesmas ${nomes.size} variáveis com os mesmos valores`);
}

const temas = { claro: raiz, escuro: new Map([...raiz, ...escuroAuto]) };
console.log('Contraste AA nos temas claro e escuro');
let medidos = 0;
for (const [nomeTema, vars] of Object.entries(temas)) {
  for (const [nome, frente, fundo, minimo, contorno] of PARES) {
    const a = rgb(resolver(vars, vars.get(frente)));
    const b = rgb(resolver(vars, vars.get(fundo)));
    if (!a || !b) { falhas.push(`${nomeApp} ${nomeTema}: ${nome} – não consegui ler ${!a ? frente : fundo} como cor (#rrggbb)`); continue; }
    let r = contraste(a, b);
    let via = '';
    const c = contorno ? rgb(resolver(vars, vars.get(contorno))) : null;
    if (r < minimo && c && contraste(c, b) > r) { r = contraste(c, b); via = ` (pelo contorno ${contorno})`; }
    medidos++;
    if (r < minimo) falhas.push(`${nomeApp} ${nomeTema}: ${nome} = ${r.toFixed(2)}:1 (mínimo ${minimo}:1)${via}`);
  }
}
if (!falhas.some((f) => / (claro|escuro):/.test(f))) ok(`${medidos} pares medidos (${PARES.length} por tema), nenhum abaixo do mínimo`);

// Largura fixa acima de 360 px (o app é feito para celular de 360 px): só aviso.
// (as condições de @media, como "(min-width: 700px)", não são largura de elemento.)
for (const m of semComentarios.matchAll(/(?<![-\w(]\s*)(width|min-width)\s*:\s*(\d+)px/g)) {
  if (semComentarios[m.index - 1] === '(') continue;
  if (Number(m[2]) > 360) avisos.push(`${arquivo} tem "${m[0]}" (largura fixa acima de 360 px)`);
}
}

// ---------- service worker ----------
console.log('Service worker: lista ARQUIVOS');
const sw = readFileSync(join(PUBLIC, 'sw.js'), 'utf8');
const versao = /const VERSAO\s*=\s*'([^']+)'/.exec(sw)?.[1];
const lista = /const ARQUIVOS\s*=\s*\[([\s\S]*?)\];/.exec(sw)?.[1];
if (!versao) falhas.push('sw.js: não achei const VERSAO');
if (!lista) falhas.push('sw.js: não achei const ARQUIVOS');
const arquivos = [...(lista ?? '').matchAll(/'([^']*)'/g)].map((m) => m[1]);
const repetidos = arquivos.filter((a, i) => arquivos.indexOf(a) !== i);
if (repetidos.length) falhas.push(`sw.js: itens repetidos em ARQUIVOS: ${repetidos.join(', ')}`);
const faltando = arquivos.filter((a) => a !== './' && !existsSync(join(PUBLIC, a)));
if (faltando.length) falhas.push(`sw.js: ARQUIVOS lista o que não existe em public/ (a instalação do PWA quebra inteira): ${faltando.join(', ')}`);
else ok(`os ${arquivos.length} itens de ARQUIVOS existem (${versao})`);

function listar(dir) {
  return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? listar(p) : [p]; });
}
const precisam = listar(PUBLIC)
  .map((p) => relative(PUBLIC, p).split('\\').join('/'))
  .filter((p) => /^((js|app)\/.*\.js|app\/.*\.css|data\/.*\.json)$/.test(p)); // public/css é só do Prato, que tem a lista dele
const fora = precisam.filter((p) => !arquivos.includes(p));
if (fora.length) falhas.push(`sw.js: arquivos de public/ fora de ARQUIVOS (não funcionam offline): ${fora.join(', ')}`);
else ok(`todo JS, CSS e dado de public/ (${precisam.length}) está em ARQUIVOS`);

// Imports relativos dos módulos apontam para arquivos que existem.
const quebrados = [];
for (const p of precisam.filter((x) => x.endsWith('.js'))) {
  const txt = readFileSync(join(PUBLIC, p), 'utf8');
  for (const m of txt.matchAll(/(?:import|from)\s*\(?\s*['"`](\.{1,2}\/[^'"`]+)['"`]/g)) {
    const alvo = join(PUBLIC, p, '..', m[1]);
    if (!existsSync(alvo)) quebrados.push(`${p} → ${m[1]}`);
  }
}
if (quebrados.length) falhas.push(`imports relativos quebrados: ${quebrados.join(', ')}`);
else ok('imports relativos dos módulos existem');

for (const a of avisos) console.log('  ! aviso: ' + a);
if (falhas.length) {
  console.log(`\n${falhas.length} falha(s):`);
  for (const f of falhas) console.log('  ✗ ' + f);
  process.exit(1);
}
console.log('\nChecagens do app: tudo certo.');
