// Prato sem internet. Rede primeiro, porque o app é leve; sem rede (ou com ela presa por 3 s), vale a cópia guardada.
// A lista é escrita por node tools/versionar.mjs. Nada de fora do site passa por aqui: login, banco e IA vão direto.
const CACHE = 'prato-v1';
const ARQUIVOS = [
  './', '../css/app.css', '../css/componentes.css', '../fonts/dm-sans.woff2', '../fonts/fraunces.woff2', '../fonts/permanent-marker.woff2',
  '../js/nucleo/armazenamento.js', '../js/nucleo/datas.js', '../js/nucleo/firebase-config.js', '../js/nucleo/limpar.js', '../js/nucleo/pacote.js',
  '../js/nucleo/tema.js', 'css/prato.css', 'data/alimentos.json', 'icons/icone-192.png', 'icons/icone-512.png', 'icons/icone.svg', 'index.html',
  'js/app.js', 'js/nucleo/contexto.js', 'js/nucleo/estado.js', 'js/nucleo/fotos.js', 'js/nucleo/ia.js', 'js/nucleo/nuvem.js', 'js/nucleo/ui.js',
  'js/regras/alimentos.js', 'js/regras/cardapio.js', 'js/regras/conversa.js', 'js/regras/corpo.js', 'js/regras/fontes.js', 'js/regras/melhorar.js',
  'js/regras/plano.js', 'js/telas/comida.js', 'js/telas/conversa.js', 'js/telas/corpo.js', 'js/telas/evolucao.js', 'js/telas/hoje.js',
  'js/telas/perfil.js', 'js/telas/plano.js', 'manifest.webmanifest',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('prato-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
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
