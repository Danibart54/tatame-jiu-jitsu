// Service worker: app instalável e utilizável offline (os vídeos precisam de internet).
const VERSAO = 'tatame-v56';
const ARQUIVOS = [
  'js/rascunho-treino.js', 'js/treinador.js', 'js/telas/arvore.js', 'js/telas/laboratorio.js',
  'css/treinador.css', 'css/arvore.css', 'css/laboratorio.css',
  'js/faixas.js', 'js/telas/faixas.js', 'js/telas/criador.js', 'js/telas/guias.js', 'css/faixas.css', 'css/criador.css',
  './', 'index.html', 'css/app.css', 'fonts/fraunces.woff2', 'fonts/dm-sans.woff2', 'fonts/permanent-marker.woff2', 'icons/icone-512.png', 'manifest.webmanifest', 'icons/icone.svg', 'icons/icone-192.png',
  'js/relatar.js', 'js/linguagem.js', 'js/explorador.js', 'js/buscas.js', 'js/telas/buscas.js',
  'js/professor-particular.js', 'js/telas/professor-particular.js', 'js/player.js', 'js/comparar.js', 'js/telas/comparar.js',
  'js/app.js', 'js/dados.js', 'js/estado.js', 'js/evolucao.js', 'js/armazenamento.js', 'js/datas.js', 'js/ui.js', 'js/video.js', 'js/graficos.js', 'js/tema.js',
  'js/conquistas-jogo.js', 'js/dna.js', 'js/missoes.js', 'js/padroes.js', 'js/simulador.js',
  'js/telas/dna.js', 'js/telas/missoes.js', 'js/telas/padroes.js', 'js/telas/simulador.js',
  'js/rolas.js', 'js/adaptativo.js', 'js/professor.js', 'js/mapa-jogo.js', 'js/revisar-rola.js',
  'js/telas/rolas.js', 'js/telas/mapa-jogo.js', 'js/telas/revisar-rola.js',
  'js/sincronizacao.js', 'js/firebase-config.js', 'js/mobilidade-dados.js',
  'js/telas/hoje.js', 'js/telas/estudar.js', 'js/telas/analise.js', 'js/telas/treino.js', 'js/telas/calendario.js', 'js/telas/progresso.js', 'js/telas/mapa-conhecimento.js', 'js/telas/mobilidade.js', 'js/telas/cadeia.js', 'js/telas/tatame.js', 'js/telas/lutas.js', 'js/telas/posicoes.js',
  'data/biblioteca.json', 'data/quiz-0.json', 'data/quiz-1.json', 'data/quiz-2.json',
  'data/quiz-3.json', 'data/quiz-4.json', 'data/quiz-5.json',
  'data/tecnicas.json', 'data/trilhas.json', 'data/lutas.json', 'data/novidades.json', 'data/posicoes.json',
  'img/posicoes/guarda-fechada.svg', 'img/posicoes/cem-kg.svg', 'img/posicoes/montada.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(
    // O arquivo integral é apenas para ferramentas e clientes legados.
    ARQUIVOS.filter(a => a !== 'data/tecnicas.json')
  )).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Rede primeiro (para pegar atualizações da base de técnicas), cache quando offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Só arquivos do próprio app; login e banco de dados (Firebase) nunca passam pelo cache.
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Pacotes da mesma instalação são atômicos com o índice e reutilizados offline.
  if (/\/data\/(biblioteca|quiz-\d+)\.json$/.test(url.pathname)) {
    e.respondWith(caches.open(VERSAO).then(async c => (await c.match(e.request)) ?? fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copia = r.clone();
        caches.open(VERSAO).then((c) => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r ?? caches.match('index.html'))),
  );
});
