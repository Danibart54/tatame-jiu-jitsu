// Jornada instalado: o que está guardado abre na hora, com ou sem internet (ADR 011). A versão nova se instala inteira por trás.
// A lista e a versão são escritas por node tools/versionar.mjs: mudou um arquivo, muda a versão. Login, banco e IA vão direto.
const CACHE = 'jornada-0';
const ARQUIVOS = [
  './', '../js/nucleo/armazenamento.js', '../js/nucleo/datas.js', '../js/nucleo/firebase-config.js', '../js/nucleo/limpar.js', '../js/nucleo/pacote.js',
  '../js/nucleo/tema.js', 'css/prato.css', 'data/alimentos.json', 'fonts/bricolage.woff2', 'fonts/figtree.woff2', 'icons/icone-192.png',
  'icons/icone-512.png', 'icons/icone.svg', 'index.html', 'js/app.js', 'js/nucleo/contexto.js', 'js/nucleo/estado.js', 'js/nucleo/fotos.js',
  'js/nucleo/ia.js', 'js/nucleo/nuvem.js', 'js/nucleo/ui.js', 'js/regras/alimentos.js', 'js/regras/cardapio.js', 'js/regras/conversa.js',
  'js/regras/corpo.js', 'js/regras/fontes.js', 'js/regras/melhorar.js', 'js/regras/plano.js', 'js/telas/comida.js', 'js/telas/conversa.js',
  'js/telas/corpo.js', 'js/telas/evolucao.js', 'js/telas/hoje.js', 'js/telas/perfil.js', 'js/telas/plano.js', 'manifest.webmanifest',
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
