// Jornada sem internet. Rede primeiro, para a versão nova chegar logo; sem rede (ou com ela presa por 3 s), vale a cópia guardada.
// A lista é escrita por node tools/versionar.mjs. Nada de fora do site passa por aqui: login, banco e IA vão direto.
const CACHE = 'jornada-v1';
const ARQUIVOS = [
  './', '../data/biblioteca.json', '../data/lutas.json', '../data/novidades.json', '../data/posicoes.json', '../data/trilhas.json',
  '../js/jogos/baralho.js', '../js/jogos/domino.js', '../js/nucleo/armazenamento.js', '../js/nucleo/chaves.js', '../js/nucleo/dados.js',
  '../js/nucleo/datas.js', '../js/nucleo/estado.js', '../js/nucleo/firebase-config.js', '../js/nucleo/limpar.js', '../js/nucleo/linguagem.js',
  '../js/nucleo/pacote.js', '../js/nucleo/sincronizacao.js', '../js/nucleo/sorteio.js', '../js/nucleo/tema.js', '../js/regras/alem.js',
  '../js/regras/caderno.js', '../js/regras/ciclo.js', '../js/regras/conquistas-jogo.js', '../js/regras/evolucao.js', '../js/regras/exame.js',
  '../js/regras/faixas.js', '../js/regras/foco.js', '../js/regras/manutencao.js', '../js/regras/padroes.js', '../js/regras/rolas.js',
  '../js/regras/simulado.js', '../js/regras/treinador.js', '../prato/data/alimentos.json', 'app.js', 'fonts/schibsted.woff2', 'icons/icone-192.png',
  'icons/icone-512.png', 'icons/icone.svg', 'index.css', 'index.html', 'manifest.webmanifest',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('jornada-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), rede = fetch(e.request).then(async (r) => { if (r.ok) await c.put(e.request, r.clone()); return r; });
    const guardado = () => c.match(e.request, { ignoreSearch: true }).then((r) => r ?? (e.request.mode === 'navigate' ? c.match('./') : undefined));
    const primeiro = await Promise.race([rede.catch(() => null), new Promise((ok) => { setTimeout(() => ok(null), 3000); })]);
    if (primeiro) return primeiro;
    return await guardado() ?? rede;
  })());
});
