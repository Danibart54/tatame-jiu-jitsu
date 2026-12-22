// Service worker: app instalável e utilizável offline (os vídeos precisam de internet).
const VERSAO = 'tatame-v69';
const ARQUIVOS = [
  'js/boneco.js','js/telas/movimento.js','data/bonecos.json',
  'js/conserta.js', 'js/telas/conserta.js', 'js/leitura.js', 'js/telas/leitura.js',
  'js/baralho.js', 'js/sorteio.js', 'js/principio-secreto.js', 'js/regra-do-dia.js', 'js/telas/jogar.js', 'js/telas/luta.js', 'js/telas/principio.js', 'js/telas/regra.js', 'css/jogar.css',
  'js/balanco.js','js/telas/balanco.js','css/balanco.css',
  'js/exame.js','js/telas/exame.js','js/simulado.js','js/telas/simulado.js',
  'js/planejamento.js','js/telas/planejamento.js','css/planejamento.css',
  'js/telas/filme.js','css/filme.css',
  'js/rascunho-treino.js', 'js/treinador.js', 'js/foco.js', 'js/telas/arvore.js', 'js/telas/laboratorio.js',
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

// Perguntas: 1,6 MB que não precisam segurar a abertura. Entram depois, quando o app avisa que já abriu.
const PACOTES = ARQUIVOS.filter(a => /^data\/quiz-\d+\.json$/.test(a));
const lerVersao = async r => r ? (await r.clone().json().catch(() => ({}))).versao : undefined;

/** Só guarda o pacote da mesma versão do índice instalado: misturar versões trocaria perguntas de lugar. */
async function buscarPacote(c, pedido) {
  const r = await fetch(pedido, { cache: 'no-cache' });
  if (r.ok && await lerVersao(r) === await lerVersao(await c.match('data/biblioteca.json'))) await c.put(pedido, r.clone());
  return r;
}

/** Uma atualização que não mexe no conteúdo reaproveita as perguntas já baixadas. */
async function herdarPacotes(c) {
  const versao = await lerVersao(await c.match('data/biblioteca.json'));
  for (const nome of await caches.keys()) {
    if (nome === VERSAO) continue;
    const antigo = await caches.open(nome);
    for (const p of PACOTES) {
      const r = await antigo.match(p);
      if (r && await lerVersao(r) === versao) await c.put(p, r);
    }
  }
}

self.addEventListener('message', (e) => {
  if (e.data !== 'baixar-perguntas') return;
  e.waitUntil(caches.open(VERSAO).then(async c => {
    // Um por vez, para não disputar a rede com a tela.
    for (const p of PACOTES) if (!await c.match(p)) await buscarPacote(c, p).catch(() => {});
  }));
});

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(
    // O arquivo integral é apenas para ferramentas e clientes legados.
    ARQUIVOS.filter(a => a !== 'js/telas/movimento.js' && a !== 'data/bonecos.json' && a !== 'js/boneco.js' && a !== 'data/tecnicas.json' && !PACOTES.includes(a))
  ).then(() => herdarPacotes(c))).then(() => self.skipWaiting()));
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
    e.respondWith(caches.open(VERSAO).then(async c => (await c.match(e.request)) ??
      (url.pathname.includes('/quiz-') ? buscarPacote(c, e.request.url) : fetch(e.request))));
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
