import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { posix } from 'node:path';

const codigo = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
const versaoSw = codigo.match(/VERSAO = '([^']+)'/)[1];
const chave = x => new URL(typeof x === 'string' ? x : x.url, 'https://app.test/').pathname;

/** Service worker de mentira: caches em memória e uma rede que anota os pedidos. */
const nPacotes = new Set(codigo.match(/data\/quiz-\d+\.json/g)).size;
function montar(rede, antigos = {}) {
  const guardados = new Map(), eventos = {}, pedidos = [];
  const abrir = nome => {
    if (!guardados.has(nome)) guardados.set(nome, new Map());
    const m = guardados.get(nome);
    return {
      match: async k => m.get(chave(k))?.clone(), put: async (k, r) => { m.set(chave(k), r); },
      add: async k => { const r = await fetch(k); if (!r.ok) throw Error(r.status); m.set(chave(k), r); },
      addAll: async l => { for (const k of l) m.set(chave(k), await fetch(k)); },
    };
  };
  const fetch = async k => { pedidos.push(chave(k)); return rede(chave(k)); };
  for (const [nome, itens] of Object.entries(antigos)) {
    guardados.set(nome, new Map(Object.entries(itens).map(([k, v]) => [chave(k), Response.json(v)])));
  }
  vm.runInNewContext(codigo, { URL, Response, fetch, location: { origin: 'https://app.test' },
    caches: { open: async n => abrir(n), keys: async () => [...guardados.keys()], delete: async n => guardados.delete(n), match: async k => { for (const m of guardados.values()) if (m.has(chave(k))) return m.get(chave(k)).clone(); } },
    self: { addEventListener: (n, f) => { eventos[n] = f; }, skipWaiting() {}, clients: { claim() {} } } });
  const disparar = async (nome, dados = {}) => {
    let espera;
    eventos[nome]({ ...dados, waitUntil: p => { espera = p; }, respondWith: p => { espera = p; } });
    return espera;
  };
  return { disparar, pedidos, atual: () => guardados.get(versaoSw), quizzes: () => [...guardados.get(versaoSw).keys()].filter(k => k.includes('/quiz-')) };
}
const servir = versao => () => Response.json({ versao });

test('a instalação não espera as perguntas e o aviso do app completa os pacotes uma vez', async () => {
  const w = montar(servir('a'));
  await w.disparar('install');
  assert.ok(w.atual().has('/data/biblioteca.json'));
  assert.ok(!w.pedidos.some(p => p.includes('quiz-') || p.includes('tecnicas.json')));
  await w.disparar('message', { data: 'baixar-perguntas' });
  assert.equal(w.quizzes().length, nPacotes);
  const antes = w.pedidos.length;
  await w.disparar('message', { data: 'baixar-perguntas' });
  assert.equal(w.pedidos.length, antes);
});

test('pacote de outra versão ou com falha não é guardado', async () => {
  const w = montar(p => p.endsWith('quiz-0.json') ? Response.json({ versao: 'nova' })
    : p.endsWith('quiz-1.json') ? new Response(null, { status: 503 }) : Response.json({ versao: 'a' }));
  await w.disparar('install');
  await w.disparar('message', { data: 'baixar-perguntas' });
  assert.deepEqual(w.quizzes().sort(), Array.from({ length: nPacotes - 2 }, (_, i) => `/data/quiz-${i + 2}.json`));
});

test('atualização só de código herda as perguntas; conteúdo novo não herda', async () => {
  for (const [versao, total] of [['a', 1], ['b', 0]]) {
    const w = montar(servir('a'), { 'tatame-v1': { 'data/quiz-3.json': { versao } } });
    await w.disparar('install');
    assert.equal(w.quizzes().length, total);
  }
});

test('abrir um quiz antes do download guarda o pacote e a segunda leitura vem do aparelho', async () => {
  const w = montar(servir('a'));
  await w.disparar('install');
  const request = { method: 'GET', url: 'https://app.test/data/quiz-2.json' };
  await w.disparar('fetch', { request });
  const antes = w.pedidos.length;
  assert.equal((await (await w.disparar('fetch', { request })).json()).versao, 'a');
  assert.equal(w.pedidos.length, antes);
});

test('a instalação guarda todo módulo que a abertura precisa: sem isso o app não abre sem internet', async () => {
  const w = montar(servir('a'));
  await w.disparar('install');
  const pagina = readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8');
  const vistos = new Set(), fila = [...pagina.matchAll(/<script[^>]* src="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(fila, ['js/nucleo/versao.js', 'app/app.js'], 'quem vigia a versão nova abre antes do app');
  while (fila.length) {
    const arq = fila.pop();
    if (vistos.has(arq)) continue;
    vistos.add(arq);
    const js = readFileSync(new URL('../../public/' + arq, import.meta.url), 'utf8');
    for (const m of js.matchAll(/(?:^|[;}])\s*(?:(?:import|export)\b[^;()]*?from|import)\s*['"](\.[^'"]+)['"]/gm)) fila.push(posix.join(posix.dirname(arq), m[1]));
  }
  assert.ok(vistos.size > 40);
  assert.deepEqual([...vistos].filter(a => !w.atual().has('/' + a)), []);
});

test('resposta com erro não apaga a cópia guardada', async () => {
  let fora = false;
  const w = montar(() => (fora ? new Response('erro', { status: 503 }) : Response.json({ versao: 'a' })));
  await w.disparar('install');
  const request = { method: 'GET', url: 'https://app.test/app/app.js' };
  fora = true;
  await w.disparar('fetch', { request });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(w.atual().get('/app/app.js').status, 200);
  fora = false;
  await w.disparar('fetch', { request: { ...request, url: 'https://app.test/data/bonecos-01.json' } });
  await new Promise((r) => setTimeout(r, 5));
  assert.ok(w.atual().has('/data/bonecos-01.json'));
});

test('com a rede presa ou cortada, o app abre do que está instalado, sem esperar', async () => {
  let presa = false;
  const w = montar(() => (presa ? new Promise(() => {}) : Response.json({ versao: 'a' })));
  await w.disparar('install');
  await w.disparar('message', { data: 'baixar-perguntas' });
  presa = true;
  for (const url of ['', 'app/app.js', 'js/jogos/movimento.js', 'data/biblioteca.json', 'data/bonecos-07.json', 'data/quiz-1.json']) {
    const r = await Promise.race([w.disparar('fetch', { request: { method: 'GET', url: 'https://app.test/' + url } }), new Promise((ok) => setTimeout(ok, 300))]);
    assert.ok(r?.ok, url || 'página');
  }
});

test('sem internet, a página cai no index e um dado que falta dá erro em vez de HTML', async () => {
  let fora = false;
  const w = montar(() => { if (fora) throw Error('sem rede'); return Response.json({ versao: 'a' }); });
  await w.disparar('install');
  fora = true;
  assert.ok((await w.disparar('fetch', { request: { method: 'GET', mode: 'navigate', url: 'https://app.test/qualquer' } })).ok);
  await assert.rejects(w.disparar('fetch', { request: { method: 'GET', mode: 'cors', url: 'https://app.test/data/bonecos-02.json' } }));
});

test('no servidor de desenvolvimento o arquivo mudado aparece na hora', () => {
  assert.ok(codigo.includes('const DIRETO = false;'));
  assert.ok(readFileSync(new URL('../servidor.mjs', import.meta.url), 'utf8').includes("replace('const DIRETO = false', 'const DIRETO = true')"));
});
