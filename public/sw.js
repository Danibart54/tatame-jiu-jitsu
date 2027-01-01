// Service worker: app instalável e utilizável offline (os vídeos precisam de internet).
const VERSAO = 'tatame-v137-8fd2b592d8';
const ARQUIVOS = [
  // Página e aparência
  './', 'fonts/archivo.woff2', 'icons/icone-192.png', 'icons/icone-512.png', 'icons/icone.svg', 'index.html', 'manifest.webmanifest',
  // Núcleo
  'js/nucleo/agentes.js', 'js/nucleo/armazenamento.js', 'js/nucleo/chaves.js', 'js/nucleo/comparar.js', 'js/nucleo/dados.js', 'js/nucleo/datas.js',
  'js/nucleo/espelho.js', 'js/nucleo/estado.js', 'js/nucleo/firebase-config.js', 'js/nucleo/graficos.js', 'js/nucleo/leitor.js',
  'js/nucleo/lembrete-config.js', 'js/nucleo/lembrete.js', 'js/nucleo/limpar.js', 'js/nucleo/linguagem.js', 'js/nucleo/pacote.js', 'js/nucleo/player.js',
  'js/nucleo/professor-config.js', 'js/nucleo/professor-ia.js', 'js/nucleo/relatar.js', 'js/nucleo/rotas.js', 'js/nucleo/servidor-config.js',
  'js/nucleo/servidor.js', 'js/nucleo/sessao.js', 'js/nucleo/sincronizacao.js', 'js/nucleo/sorteio.js', 'js/nucleo/tema.js', 'js/nucleo/ui.js',
  'js/nucleo/versao.js', 'js/nucleo/video.js',
  // Regras de treino e estudo
  'js/regras/adaptativo.js', 'js/regras/alem.js', 'js/regras/arvore.js', 'js/regras/balanco.js', 'js/regras/buscas.js', 'js/regras/caderno.js',
  'js/regras/ciclo.js', 'js/regras/comparar.js', 'js/regras/conquistas-jogo.js', 'js/regras/criador.js', 'js/regras/descanso.js', 'js/regras/dia.js',
  'js/regras/dna.js', 'js/regras/em-casa.js', 'js/regras/evolucao.js', 'js/regras/exame.js', 'js/regras/explorador.js', 'js/regras/faixas.js',
  'js/regras/fala.js', 'js/regras/filmar.js', 'js/regras/foco.js', 'js/regras/folha.js', 'js/regras/laboratorio.js', 'js/regras/leitura.js',
  'js/regras/manutencao.js', 'js/regras/mapa-jogo.js', 'js/regras/mapa-posicoes.js', 'js/regras/missoes.js', 'js/regras/mobilidade-dados.js',
  'js/regras/padroes.js', 'js/regras/planejamento.js', 'js/regras/preparacao.js', 'js/regras/pretreino.js', 'js/regras/professor-ia.js',
  'js/regras/professor-particular.js', 'js/regras/professor.js', 'js/regras/rascunho-treino.js', 'js/regras/resumo-agentes.js',
  'js/regras/revisar-rola.js', 'js/regras/rolas.js', 'js/regras/semana.js', 'js/regras/simulado.js', 'js/regras/sinta.js', 'js/regras/termos.js',
  'js/regras/treinador.js',
  // Jogos e boneco
  'js/jogos/acervo.js', 'js/jogos/apoios.js', 'js/jogos/atlas.js', 'js/jogos/baralho.js', 'js/jogos/boneco.js', 'js/jogos/boneco3d.js',
  'js/jogos/capas-exame.js', 'js/jogos/cena.js', 'js/jogos/comparar.js', 'js/jogos/conserta.js', 'js/jogos/detalhe-worker.js', 'js/jogos/detalhe.js',
  'js/jogos/domino.js', 'js/jogos/emenda.js', 'js/jogos/leitura.js', 'js/jogos/maos.js', 'js/jogos/meu-baralho.js', 'js/jogos/movimento.js',
  'js/jogos/pegada.js', 'js/jogos/principio-secreto.js', 'js/jogos/regra-do-dia.js', 'js/jogos/renderizador.js', 'js/jogos/simulado-3d.js',
  'js/jogos/simulador.js', 'js/jogos/vista3d.js', 'js/jogos/volume-gl.js',
  // Interface montada (fontes em app/)
  'app/alem.js', 'app/Alternativas.js', 'app/analise.js', 'app/app.css', 'app/app.js', 'app/arvore.js', 'app/balanco.js', 'app/cadeia.js',
  'app/caderno.js', 'app/calendario.js', 'app/CenaDaPergunta.js', 'app/ciclo.js', 'app/Comparar.js', 'app/Competir.js', 'app/conserta.js',
  'app/Desenho.js', 'app/domino.js', 'app/emcasa.js', 'app/estudar.js', 'app/exame3d.js', 'app/filmar.js', 'app/filme.js', 'app/folha.js',
  'app/folha2.js', 'app/guias.js', 'app/jogar.js', 'app/laboratorio.js', 'app/leitura.js', 'app/luta.js', 'app/lutas.js', 'app/mobilidade.js',
  'app/na-aula.js', 'app/placar.js', 'app/planejamento.js', 'app/posicoes.js', 'app/Preparacao.js', 'app/pretreino.js', 'app/principio.js',
  'app/professor.js', 'app/progresso.js', 'app/registrar.js', 'app/Relogio.js', 'app/roleta.js', 'app/semana.js', 'app/sentir.js', 'app/Sequencia.js',
  'app/simulador.js', 'app/sinta.js', 'app/tecnica.js', 'app/trilha.js', 'app/Video.js',
  // Dados
  'data/atlas.json', 'data/biblioteca.json', 'data/bonecos-01.json', 'data/bonecos-02.json', 'data/bonecos-03.json', 'data/bonecos-04.json',
  'data/bonecos-05.json', 'data/bonecos-06.json', 'data/bonecos-07.json', 'data/bonecos-08.json', 'data/bonecos-09.json', 'data/bonecos-10.json',
  'data/bonecos-11.json', 'data/bonecos-12.json', 'data/bonecos-13.json', 'data/bonecos-14.json', 'data/bonecos-15.json', 'data/bonecos-16.json',
  'data/bonecos-17.json', 'data/bonecos-18.json', 'data/bonecos-19.json', 'data/bonecos-20.json', 'data/bonecos-21.json', 'data/bonecos-22.json',
  'data/bonecos-23.json', 'data/bonecos-24.json', 'data/bonecos-25.json', 'data/bonecos-26.json', 'data/bonecos.json', 'data/lutas.json',
  'data/novidades.json', 'data/posicoes.json', 'data/quiz-0.json', 'data/quiz-1.json', 'data/quiz-2.json', 'data/quiz-3.json', 'data/quiz-4.json',
  'data/quiz-5.json', 'data/quiz-6.json', 'data/quiz-7.json', 'data/quiz-8.json', 'data/tecnicas.json', 'data/trilhas.json',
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
    // Depois, os bonecos das fichas.
    for (const p of ARQUIVOS.filter((a) => a.startsWith('data/bonecos-'))) if (!await c.match(p)) await c.add(p).catch(() => {});
  }));
});

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(
    // O arquivo integral é apenas para ferramentas e clientes legados.
    ARQUIVOS.filter(a => !/^data\/(bonecos|tecnicas)/.test(a) && !PACOTES.includes(a))
  ).then(() => herdarPacotes(c))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tatame-') && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Lembretes (nuvem/lembrete): mostra o aviso e, no toque, abre a tela dele. Só estes endereços: o aviso nunca escolhe outro.
const DESTINOS = { semana: './#/semana', hoje: './#/hoje', prato: './prato/#/hoje', cozinhar: './prato/#/plano', corpo: './prato/#/corpo' };
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data?.json() ?? {}; } catch { /* aviso sem texto */ }
  e.waitUntil(self.registration.showNotification(m.titulo ?? 'Falta fechar o dia', { body: m.texto ?? 'Uma rodada curta de quiz ou o registro do treino já conta.', icon: 'icons/icone-192.png', badge: 'icons/icone-192.png', tag: Object.hasOwn(DESTINOS, m.abrir) ? `lembrete-${m.abrir}` : 'lembrete', lang: 'pt-BR', data: { abrir: Object.hasOwn(DESTINOS, m.abrir) ? m.abrir : 'hoje' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const pedida = e.notification.data?.abrir, tela = Object.hasOwn(DESTINOS, pedida) ? pedida : 'hoje';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (abas) => {
    const aba = abas[0], destino = new URL(DESTINOS[tela], self.registration.scope).href;
    // O Prato é outra página: abre a dele em vez de mandar recado para a do Tatame.
    if (!aba || DESTINOS[tela].startsWith('./prato')) return self.clients.openWindow(destino);
    await aba.focus();
    aba.postMessage(`abrir-${tela}`);
  }));
});

// O que está instalado vem primeiro: o app abre na hora, sem internet ou com a rede presa, e sempre com arquivos da mesma versão.
// A versão nova se instala inteira por trás; app.js recarrega quando isso não atrapalha (ADR 011).
const DIRETO = false; // tools/servidor.mjs troca por true, para quem está mexendo no código ver a mudança na hora
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Só arquivos do próprio app; login e banco de dados (Firebase) nunca passam pelo cache.
  if (DIRETO || e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/sw.js') || /^\/(prato|jornada)(\/|$)/.test(url.pathname)) return; // Prato e Jornada têm o service worker deles
  e.respondWith(caches.open(VERSAO).then(async (c) => {
    const guardado = await c.match(e.request);
    if (guardado) return guardado;
    // Pacote de perguntas só entra se for da mesma versão do índice.
    if (/\/data\/quiz-\d+\.json$/.test(url.pathname)) return buscarPacote(c, e.request.url);
    try {
      const r = await fetch(e.request);
      // Resposta com erro não apaga a cópia boa.
      if (r.ok) await c.put(e.request, r.clone());
      return r;
    } catch (erro) {
      const r = await caches.match(e.request) ?? (e.request.mode === 'navigate' ? await c.match('index.html') : null);
      if (r) return r;
      throw erro;
    }
  }));
});
