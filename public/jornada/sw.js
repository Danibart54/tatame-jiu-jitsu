// Jornada instalado: o que está guardado abre na hora, com ou sem internet (ADR 011). A versão nova se instala inteira por trás.
// A lista e a versão são escritas por node tools/versionar.mjs: mudou um arquivo, muda a versão. Login, banco e IA vão direto.
const CACHE = 'jornada-8382614887';
const ARQUIVOS = [
  './', '../data/biblioteca.json', '../data/lutas.json', '../data/novidades.json', '../data/posicoes.json', '../data/trilhas.json',
  '../js/jogos/baralho.js', '../js/jogos/domino.js', '../js/nucleo/armazenamento.js', '../js/nucleo/chaves.js', '../js/nucleo/dados.js',
  '../js/nucleo/datas.js', '../js/nucleo/estado.js', '../js/nucleo/firebase-config.js', '../js/nucleo/limpar.js', '../js/nucleo/linguagem.js',
  '../js/nucleo/pacote.js', '../js/nucleo/sincronizacao.js', '../js/nucleo/sorteio.js', '../js/nucleo/tema.js', '../js/nucleo/versao.js',
  '../js/regras/alem.js', '../js/regras/caderno.js', '../js/regras/ciclo.js', '../js/regras/conquistas-jogo.js', '../js/regras/descanso.js',
  '../js/regras/dna.js', '../js/regras/evolucao.js', '../js/regras/exame.js', '../js/regras/faixas.js', '../js/regras/foco.js',
  '../js/regras/manutencao.js', '../js/regras/padroes.js', '../js/regras/rolas.js', '../js/regras/simulado.js', '../js/regras/treinador.js',
  '../prato/data/alimentos.json', 'app.js', 'fonts/schibsted.woff2', 'icons/icone-192.png', 'icons/icone-512.png', 'icons/icone.svg', 'index.css',
  'index.html', 'manifest.webmanifest',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('jornada-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const DIRETO = false; // tools/servidor.mjs troca por true, para quem está mexendo no código ver a mudança na hora
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (DIRETO || e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/sw.js')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), guardado = await c.match(e.request, { ignoreSearch: true }) ?? (e.request.mode === 'navigate' ? await c.match('./') : undefined);
    if (guardado) return guardado;
    const r = await fetch(e.request);
    if (r.ok) await c.put(e.request, r.clone());
    return r;
  })());
});
