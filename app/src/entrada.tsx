import { criarArmazenamento, lerLocal, registrarErro } from '@tatame/nucleo/armazenamento.js';
import { base, carregarBase } from '@tatame/nucleo/dados.js';
import { acompanharVirada, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import * as Lembrete from '@tatame/nucleo/lembrete.js';
import { iniciarAgentes } from '@tatame/nucleo/agentes.js';
import * as Servidor from '@tatame/nucleo/servidor.js';
import * as S from '@tatame/nucleo/sincronizacao.js';
import { aplicarTema } from '@tatame/nucleo/tema.js';
import { toast } from '@tatame/nucleo/ui.js';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { avisarMudanca } from './base/estado';
import { avisarRota, guardarEndereco, irPara, refazerTela } from './base/rota';
import { avisarConta } from './casca/Casca';
import './estilo/estilo.css';

// Todo erro não tratado fica nos últimos 30 deste aparelho (Progresso → Ajustes → "Copiar relatório"). Nada é enviado.
addEventListener('error', (e) => registrarErro(e.error ?? e.message, 'erro não tratado'));
addEventListener('unhandledrejection', (e) => registrarErro(e.reason, 'promessa rejeitada'));

const raiz = document.getElementById('app')!;
const rotaAtual = () => location.hash.replace(/^#\/?/, '').split(/[#/]/)[0] || 'hoje';

function ligarRotas() {
  guardarEndereco();
  addEventListener('hashchange', () => {
    guardarEndereco();
    // Sem movimento quando a pessoa pediu menos movimento, com janela aberta ou em navegador antigo.
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('dialog[open]') || document.hidden) { avisarRota(); return; }
    document.startViewTransition(() => flushSync(avisarRota)).ready.catch(() => {});
  });
}

/** Telas que guardam algo pela metade: progresso vindo de outro aparelho não pode refazê-las. */
const OCUPADAS = /planejamento|filme|analise|mobilidade|alem|cadeia|luta|principio|conserta|sombra|contato|antes|peso|filmar|sinta|domino|roleta|simulado|simulador|arvore|laboratorio|professor|tecnica/;
const DE_CONTA = ['progresso', 'professor', 'calendario', 'planejamento', 'filme', 'caderno', 'pretreino', 'semana'];
const redesenhar = refazerTela;

async function iniciar() {
  E.iniciar(S.comSincronizacao(criarArmazenamento()));
  aplicarTema(E.obter().config.tema);
  try { await carregarBase(); } catch (e) {
    registrarErro(e, 'carregar base');
    raiz.innerHTML = '<main id="conteudo" class="carregando"><h2>Não foi possível carregar a base de técnicas.</h2><p>Confira a conexão e recarregue a página.</p></main>';
    return;
  }
  // Técnicas unidas ou renomeadas: o progresso salvo passa para o id atual.
  E.aplicarRedirecionamentos(base.redirecionados);
  // Anos encerrados: as análises viram resumo; o detalhe fica guardado neste aparelho.
  try { E.fecharAnosEncerrados(); } catch (e) { registrarErro(e, 'fechar anos'); }
  E.aoConquistar((c: any) => toast(`Conquista: ${c.nome}`));
  ligarRotas();

  let ultimoUid: string | null | undefined;
  S.aoMudarSituacao((sit: any) => {
    avisarConta(sit);
    const uid = (S.usuarioAtual() as any)?.uid ?? null;
    if (uid !== ultimoUid) { ultimoUid = uid; if (DE_CONTA.includes(rotaAtual())) redesenhar(); }
  });

  // Comemora quando o dia de hoje passa a contar na sequência.
  let contava = E.sequenciaDias().hojeFeito, dia = hoje();
  acompanharVirada(() => { contava = E.sequenciaDias().hojeFeito; if (dia !== hoje()) { dia = hoje(); if (rotaAtual() === 'pretreino') redesenhar(); } avisarMudanca(); });
  // Voltou da Jornada, que também registra treino: abre de novo, para não gravar por cima com o que era antes.
  addEventListener('pageshow', (e) => { if (e.persisted && (lerLocal('tatame.progresso.v1') as any)?.atualizadoEm !== (E.obter() as any).atualizadoEm) location.reload(); });
  E.aoSalvar(() => {
    const s = E.sequenciaDias();
    if (s.hojeFeito && !contava) toast(`Ofensiva: ${s.atual} ${s.atual === 1 ? 'dia' : 'dias'}. Hoje já conta.`);
    contava = s.hojeFeito;
    avisarMudanca();
    Lembrete.avisarCumprido();
  });
  E.aoMudarDeFora(() => {
    contava = E.sequenciaDias().hojeFeito;
    aplicarTema(E.obter().config.tema);
    avisarMudanca();
    if (!document.querySelector('dialog[open]') && !OCUPADAS.test(location.hash)) redesenhar();
    Lembrete.avisarCumprido();
    toast('Progresso atualizado com o de outro aparelho.');
  });

  createRoot(raiz).render(<App />);

  S.iniciarSincronizacao();
  iniciarAgentes();
  Servidor.iniciarServidor();
  let mantido = false;
  S.aoMudarSituacao(() => { if (!mantido && S.usuarioAtual()) { mantido = true; Lembrete.manter(); } });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const sw = navigator.serviceWorker;
    // Com o app já na tela, baixa as perguntas que faltam para estudar sem internet.
    const completar = () => sw.ready.then((r) => r.active?.postMessage('baixar-perguntas'));
    setTimeout(completar, 3000);
    // Quem troca a tela para a versão nova é nucleo/versao.js, que o index.html abre antes deste arquivo.
    sw.addEventListener('controllerchange', completar);
    // No iPhone o app fica aberto por dias: ao voltar para ele, pergunta se há versão nova.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sw.getRegistration().then((r) => r?.update()).catch(() => {}); });
    sw.addEventListener('message', (e) => { if (e.data === 'abrir-hoje') irPara('#/hoje'); if (e.data === 'abrir-semana') irPara('#/semana'); });
    sw.register('sw.js').catch((e) => registrarErro(e, 'service worker'));
  }
}

iniciar();
