import { acompanharVirada, hoje } from './nucleo/datas.js';
import { carregarBase, base } from './nucleo/dados.js';
import * as E from './nucleo/estado.js';
import { criarArmazenamento, registrarErro } from './nucleo/armazenamento.js';
import { aplicarTema } from './nucleo/tema.js';
import { toast, ICONES } from './nucleo/ui.js';
import { cuidarDoFoco, focarTela } from './nucleo/leitor.js';
import { renderArvore } from './telas/arvore.js';
import { renderLaboratorio } from './telas/laboratorio.js';
import { renderProfessor } from './telas/professor-particular.js';
import { renderGuia, renderGuias } from './telas/guias.js';
import { renderHoje } from './telas/hoje.js';
import { renderEstudar, renderTrilha, renderTecnica } from './telas/estudar.js';
import { renderAnalise } from './telas/analise.js';
import { renderSimulador } from './telas/simulador.js';
import { renderBaralho, renderJogar } from './telas/jogar.js';
import { renderLuta } from './telas/luta.js';
import { renderSinta } from './telas/sinta.js';
import { renderFilmar } from './telas/filmar.js';
import { renderDomino } from './telas/domino.js';
import { renderRoleta } from './telas/roleta.js';
import { renderPretreino } from './telas/pretreino.js';
import { renderCaderno } from './telas/caderno.js';
import { renderSimulado } from './telas/simulado.js';
import { renderConserta } from './telas/conserta.js';
import { renderAlem } from './telas/alem.js';
import { pararRelogio } from './telas/relogio.js';
import { renderAntes, renderContato, renderPeso, renderSombra } from './telas/leitura.js';
import { renderPrincipio } from './telas/principio.js';
import { renderCadeia } from './telas/cadeia.js';
import { renderCalendario } from './telas/calendario.js';
import { renderProgresso } from './telas/progresso.js';
import { renderMobilidade } from './telas/mobilidade.js';
import { renderPlanejamento } from './telas/planejamento.js';
import { renderFilme } from './telas/filme.js';
import { renderLutas } from './telas/lutas.js';
import { renderPosicoes, renderPosicao } from './telas/posicoes.js';
import * as S from './nucleo/sincronizacao.js';
import * as Lembrete from './nucleo/lembrete.js';

const main = document.getElementById('conteudo');

// Registro de erros (item 23): todo erro não tratado fica nos últimos 30 deste aparelho
// (Progresso → Ajustes → "Copiar relatório"). Nada é enviado a servidor.
window.addEventListener('error', (e) => registrarErro(e.error ?? e.message, 'erro não tratado'));
window.addEventListener('unhandledrejection', (e) => registrarErro(e.reason, 'promessa rejeitada'));

let perguntaProfessor = '';
function irPara(destino, pergunta = '') {
  perguntaProfessor = destino === '#/professor' && typeof pergunta === 'string' ? pergunta : '';
  if (destino === 'voltar') history.back();
  else if (location.hash === destino) rotear();
  else location.hash = destino;
}

function desenhar() {
  const [rota, param] = (location.hash.replace(/^#\/?/, '').split('#')[0] || 'hoje').split('/');
  const aba = { planejamento: "hoje", filme: "estudar", hoje: 'hoje', mobilidade: 'hoje', pretreino: 'hoje', estudar: 'estudar', guia: 'estudar', guias: 'estudar', professor: 'estudar', arvore: 'estudar', laboratorio: 'estudar', trilha: 'estudar', tecnica: 'estudar', analise: 'estudar', cadeia: 'jogar', jogar: 'jogar', luta: 'jogar', baralho: 'jogar', principio: 'jogar', conserta: 'jogar', sombra: 'jogar', contato: 'jogar', antes: 'jogar', peso: 'jogar', simulado: 'estudar', caderno: 'estudar', filmar: 'jogar', sinta: 'jogar', domino: 'jogar', roleta: 'jogar', simulador: 'jogar', lutas: 'estudar', posicoes: 'estudar', posicao: 'estudar', calendario: 'calendario', progresso: 'progresso' }[rota] ?? 'hoje';
  document.querySelectorAll('.abas a').forEach((a) => (a.dataset.aba === aba ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));

  pararRelogio();
  main.dataset.tela = rota;
  const telas = {
    planejamento: () => renderPlanejamento(main, irPara, param),
    filme: () => renderFilme(main),
    hoje: () => renderHoje(main, irPara),
    mobilidade: () => renderMobilidade(main, irPara),
    professor: () => {
      const inicial = perguntaProfessor;
      perguntaProfessor = '';
      renderProfessor(main, irPara, inicial, param === 'lacunas');
    },
    guias: () => renderGuias(main, param),
    guia: () => renderGuia(main, param, irPara),
    estudar: () => renderEstudar(main, irPara),
    trilha: () => renderTrilha(main, param, irPara),
    tecnica: () => renderTecnica(main, param, irPara),
    analise: () => renderAnalise(main, irPara),
    arvore: () => renderArvore(main, irPara, param),
    laboratorio: () => renderLaboratorio(main, irPara, param),
    simulador: () => renderSimulador(main, irPara),
    cadeia: () => renderCadeia(main, irPara),
    jogar: () => renderJogar(main),
    luta: () => renderLuta(main, irPara, param),
    baralho: () => renderBaralho(main),
    principio: () => renderPrincipio(main),
    conserta: () => renderConserta(main, param),
    sombra: () => renderSombra(main),
    contato: () => renderContato(main),
    antes: () => renderAntes(main),
    peso: () => renderPeso(main),
    pretreino: () => renderPretreino(main),
    sinta: () => renderSinta(main, param, irPara),
    filmar: () => renderFilmar(main, param, irPara),
    domino: () => renderDomino(main),
    roleta: () => renderRoleta(main),
    caderno: () => renderCaderno(main),
    alem: () => renderAlem(main, param),
    simulado: () => renderSimulado(main, irPara),
    lutas: () => renderLutas(main, irPara),
    posicoes: () => renderPosicoes(main, irPara),
    posicao: () => renderPosicao(main, param, irPara),
    calendario: () => renderCalendario(main, irPara),
    progresso: () => renderProgresso(main, irPara),
  };
  (telas[rota] ?? telas.hoje)();
  atualizarTopo();
}

let abriu = false;
function rotear() {
  desenhar();
  // Quem usa teclado ou leitor de tela começa a tela nova pelo título, e não pelo topo da página.
  const onde = document.activeElement, main = document.getElementById('conteudo');
  if (abriu && (!onde || onde === document.body) && !document.getElementById('folha').open) focarTela(main);
  if (!abriu) cuidarDoFoco();
  abriu = true;
  if (location.hash.includes('#ajustes')) document.getElementById('ajustes')?.scrollIntoView();
  else if (location.hash === '#/estudar#defesas') document.getElementById('defesas')?.scrollIntoView();
  else window.scrollTo(0, 0);
}

function atualizarTopo() {
  const s = E.resumoSemana();
  document.getElementById('topo-info').textContent = `Semana: ${s.treinos}/${s.metaTreinos} treinos · ${s.estudos}/${s.metaEstudos} estudos${s.metaMobilidade ? ` · ${s.mobilidade}/${s.metaMobilidade} mob.` : ''}`;
  // Dias seguidos: amarelo quando hoje já conta, só o contorno quando ainda falta.
  const of = E.sequenciaDias();
  const a = document.getElementById('ofensiva');
  a.dataset.feito = String(of.hojeFeito);
  a.innerHTML = `${ICONES.chama}<span class="num">${of.atual}</span>`;
  a.setAttribute('aria-label', `${of.atual} dia(s) seguidos${of.hojeFeito ? ', hoje já conta' : of.atual ? ', faça hoje para manter' : ''}`);
}

/** Botão do topo: "Entrar" quando não há login; a inicial do nome quando já entrou. */
function atualizarConta() {
  const b = document.getElementById('botao-conta');
  if (!S.configurada()) { b.hidden = true; return; }
  const u = S.usuarioAtual();
  b.hidden = false;
  if (u) {
    b.dataset.logado = '';
    b.textContent = (u.nome ?? u.email ?? '?').trim().charAt(0).toUpperCase();
    b.setAttribute('aria-label', `Conta: ${u.nome ?? u.email}. Abrir ajustes da conta`);
    b.title = u.email ?? '';
  } else {
    delete b.dataset.logado;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Entrar</span>';
    b.setAttribute('aria-label', 'Entrar com Google');
    b.title = 'Entrar com Google para salvar o progresso na nuvem';
  }
}

async function entrarComGoogle(botao) {
  if (botao) botao.disabled = true;
  try {
    await S.entrar();
  } catch (err) {
    toast(err.message);
  } finally {
    if (botao) botao.disabled = false;
  }
}

function mostrarSituacao(sit) {
  const el = document.getElementById('sync-info');
  el.dataset.estado = sit.estado;
  el.textContent = sit.estado === 'desligado' || sit.estado === 'saiu' ? '' : S.textoSituacao(sit);
  const ajustes = document.querySelector('[data-sync-texto]');
  if (ajustes) ajustes.textContent = S.textoSituacao(sit);
}

async function iniciar() {
  E.iniciar(S.comSincronizacao(criarArmazenamento()));
  aplicarTema(E.obter().config.tema);
  try {
    await carregarBase();
  } catch (e) {
    registrarErro(e, 'carregar base');
    main.innerHTML = '<div class="cartao"><p><strong>Não foi possível carregar a base de técnicas.</strong></p><p>Confira a conexão e recarregue a página.</p></div>';
    return;
  }
  // Técnicas unidas/renomeadas: o progresso salvo passa para o id atual.
  E.aplicarRedirecionamentos(base.redirecionados);
  // Anos encerrados: as análises viram resumo (formato v2); o detalhe fica guardado neste aparelho.
  try { E.fecharAnosEncerrados(); } catch (e) { registrarErro(e, 'fechar anos'); }
  E.aoConquistar((c) => toast(`Conquista: ${c.nome}`));
  window.addEventListener('hashchange', () => {
    // #/progresso#ajustes chega como hash composto
    rotear();
  });
  rotear();

  // Progresso vindo de outro aparelho: redesenha a tela, a não ser no meio de uma
  // análise, de uma sessão de mobilidade ou com um formulário aberto.
  let ultimoUid;
  S.aoMudarSituacao((sit) => {
    mostrarSituacao(sit);
    atualizarConta();
    // Entrou ou saiu da conta: redesenha as telas que mostram o login.
    const uid = S.usuarioAtual()?.uid ?? null;
    if (uid !== ultimoUid) {
      ultimoUid = uid;
      const rota = location.hash.replace(/^#\/?/, '').split(/[#/]/)[0] || 'hoje';
      if (rota === 'progresso' || rota === 'hoje' || ['professor','calendario','planejamento','filme','caderno','pretreino'].includes(rota)) desenhar();
    }
  });
  // O link já leva a Hoje. Quando a tela já é Hoje, o endereço não muda: só volta ao começo.
  document.getElementById('topo-inicio').addEventListener('click', () => {
    if (location.hash === '#/hoje') window.scrollTo(0, 0);
  });
  document.getElementById('botao-conta').addEventListener('click', (e) => {
    if (S.usuarioAtual()) irPara('#/progresso#ajustes');
    else entrarComGoogle(e.currentTarget);
  });
  atualizarConta();
  // Comemora quando o dia de hoje passa a contar na sequência.
  let hojeContava = E.sequenciaDias().hojeFeito;
  function atualizarDia() {
    hojeContava = E.sequenciaDias().hojeFeito;
    atualizarTopo();
    // Só substitui a tela Hoje. Preserva quizzes, vídeos e formulários em uso.
    const tela = main.querySelector('[data-dia-hoje]');
    if (!tela) return;
    const dialogo = document.querySelector('dialog[open]');
    if (dialogo) {
      dialogo.addEventListener('close', atualizarDia, { once: true });
      return;
    }
    if (tela.dataset.diaHoje !== hoje()) desenhar();
  }
  acompanharVirada(atualizarDia);
  E.aoSalvar(() => {
    const of = E.sequenciaDias();
    if (of.hojeFeito && !hojeContava) toast(`${of.atual} dia(s) seguidos! Hoje já conta.`);
    hojeContava = of.hojeFeito;
    atualizarTopo();
    Lembrete.avisarCumprido();
  });
  E.aoMudarDeFora(() => {
    hojeContava = E.sequenciaDias().hojeFeito;
    aplicarTema(E.obter().config.tema);
    const ocupado = document.getElementById('folha')?.open || /planejamento|filme|analise|mobilidade|alem|cadeia|luta|principio|conserta|sombra|contato|antes|peso|filmar|sinta|domino|roleta|simulado|simulador|arvore|laboratorio|professor|tecnica/.test(location.hash) || !!document.querySelector('dialog.modo-tatame[open]');
    if (ocupado) atualizarTopo(); else desenhar();
    Lembrete.avisarCumprido();
    toast('Progresso atualizado com o de outro aparelho.');
  });
  S.iniciarSincronizacao();
  let mantido = false;
  S.aoMudarSituacao(() => { if (!mantido && S.usuarioAtual()) { mantido = true; Lembrete.manter(); } });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Com o app já na tela, baixa as perguntas que faltam para estudar sem internet.
    const completar = () => navigator.serviceWorker.ready.then((r) => r.active?.postMessage('baixar-perguntas'));
    setTimeout(completar, 3000);
    // Versão nova instalada: entra já, se você ainda não tocou em nada; senão, na próxima troca de tela.
    const tinhaVersao = !!navigator.serviceWorker.controller;
    let mexeu = false, nova = false;
    addEventListener('pointerdown', () => { mexeu = true; }, { once: true, capture: true });
    addEventListener('keydown', () => { mexeu = true; }, { once: true, capture: true });
    addEventListener('hashchange', () => { if (nova) location.reload(); });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      completar();
      if (!tinhaVersao || nova) return;
      nova = true;
      if (!mexeu) location.reload();
    });
    // No iPhone o app fica aberto por dias: ao voltar para ele, pergunta se há versão nova.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {}); });
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'abrir-hoje') irPara('#/hoje'); });
    navigator.serviceWorker.register('sw.js').catch((e) => registrarErro(e, 'service worker'));
  }
}

iniciar();
