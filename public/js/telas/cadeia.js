// Desafio "Cadeia do parceiro": o app narra a reação do parceiro e você escolhe a continuação.
// Até 5 elos. Não conta para a meta do dia nem para a sequência; elo errado só sugere revisão.
import { tecnica, nomeBloco, serveNoFoco } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { esc, pontaHtml, ICONES } from '../nucleo/ui.js';
import { estudar } from './analise.js';

let jogo = null; // { inicio, atual, elo, elos: [], escolha, fim, motivo, partida, recordeAntes }

export function renderCadeia(el, irPara) {
  if (!jogo) return renderInicio(el, irPara);
  if (jogo.fim) return renderFim(el, irPara);
  return renderElo(el, irPara);
}

function novoJogo() {
  const foco = E.obter().config.foco;
  const inicio = E.inicioCadeia((t) => serveNoFoco(t, foco));
  if (!inicio) return null;
  return { inicio, atual: inicio, elo: E.eloCadeia(inicio), elos: [], escolha: null, fim: false, recordeAntes: E.recordeCadeia() };
}

function cabecalho() {
  const estados = Array.from({ length: E.ELOS_CADEIA }, (_, i) => {
    const l = jogo?.elos[i];
    return l ? (l.acertou ? 'c' : 'x') : i === (jogo?.elos.length ?? 0) && !jogo?.fim ? 'h' : '';
  });
  const feitos = jogo?.elos.filter((l) => l.acertou).length ?? 0;
  return `
    <header class="cab-analise">
      <button type="button" class="voltar" data-sair>${ICONES.voltar}Sair</button>
      <span class="apoio onde">Cadeia do parceiro${jogo && !jogo.fim ? ` · elo ${jogo.elos.length + 1} de ${E.ELOS_CADEIA}` : ''}</span>
      ${pontaHtml({ estados, tamanho: 'p', rotulo: `${feitos} de ${E.ELOS_CADEIA} elos certos` })}
    </header>`;
}

function ligarSair(el, irPara) {
  el.querySelector('[data-sair]')?.addEventListener('click', () => {
    // Sair no meio guarda o que já foi jogado (recorde e elos fracos não se perdem).
    if (jogo && !jogo.partida && jogo.elos.length) terminar('saiu');
    jogo = null;
    irPara('#/estudar');
  });
}

function renderInicio(el, irPara) {
  const fracos = E.elosFracos().slice(0, 5);
  const recorde = E.recordeCadeia();
  el.innerHTML = `
    <a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>
    <h2 class="titulo-tela">Cadeia do parceiro</h2>
    <div class="cartao">
      <p>Você faz a técnica, o parceiro reage. <strong>Qual é a sua continuação?</strong> Acertou, a cadeia anda para a técnica escolhida. Até ${E.ELOS_CADEIA} elos.</p>
      <div class="linha sem-quebra">${pontaHtml({ graus: recorde, total: E.ELOS_CADEIA, rotulo: `Recorde: ${recorde} de ${E.ELOS_CADEIA} elos` })}
        <span class="num num-m" aria-hidden="true">${recorde}<span class="de"> de ${E.ELOS_CADEIA}</span></span><span class="apoio">recorde</span></div>
      <p class="apoio mt-2">Treino livre: não conta para a meta do dia nem para a sequência de análises.</p>
      <button type="button" class="botao fita largo alto" data-comecar>${ICONES.elos}Começar a cadeia</button>
    </div>
    ${fracos.length ? `<section class="secao" aria-labelledby="t-fracos">
      <h3 id="t-fracos">Elos fracos</h3>
      <p class="apoio">Onde a cadeia quebrou da última vez. Revisar é opcional: nada foi agendado.</p>
      <ul class="lista">${fracos.map((l) => `<li><button type="button" class="item" data-revisar="${l.de}"><span class="corpo"><span class="nome">${esc(tecnica(l.de).nome)}</span><br>
        <span class="meta">Continuação: ${esc(tecnica(l.certa)?.nome ?? '')}</span></span><span class="seta">${ICONES.seta}</span></button></li>`).join('')}</ul>
    </section>` : ''}`;
  el.querySelector('[data-comecar]').addEventListener('click', () => {
    jogo = novoJogo();
    renderCadeia(el, irPara);
    window.scrollTo(0, 0);
    el.querySelector('.alternativa')?.focus();
  });
  el.querySelectorAll('[data-revisar]').forEach((b) => b.addEventListener('click', () => estudar('avulsa', { tecnicaId: b.dataset.revisar }, irPara)));
}

function renderElo(el, irPara) {
  const t = tecnica(jogo.atual);
  const { elo } = jogo;
  const respondido = jogo.escolha != null;
  const acertou = respondido && elo.opcoes[jogo.escolha] === elo.certa;
  const certa = tecnica(elo.certa);
  el.innerHTML = `
    ${cabecalho()}
    <section class="placa-tecnica">
      <p class="apoio-placa">Você fez</p>
      <h2>${esc(t.nome)}</h2>
      <div class="meta">${esc(t.posicao_partida)} <span aria-label="leva a">→</span> ${esc(t.posicao_chegada)}</div>
    </section>
    <p class="apoio sem-margem">O parceiro reage:</p>
    <p class="reacao-parceiro">${esc(elo.reacao)}</p>
    <p class="pergunta" id="pergunta-elo">Qual é a sua continuação?</p>
    <div class="alternativas${respondido ? ' respondida' : ''}" role="group" aria-labelledby="pergunta-elo">
      ${elo.opcoes.map((id, i) => {
        const x = tecnica(id);
        const estado = !respondido ? '' : id === elo.certa ? 'certa' : jogo.escolha === i ? 'errada' : '';
        const letra = estado === 'certa' ? ICONES.check : estado === 'errada' ? ICONES.x : 'ABCD'[i];
        return `<button type="button" class="alternativa" data-op="${i}" ${respondido ? 'disabled' : ''} data-estado="${estado}">
          <span class="letra">${letra}</span><span>${esc(x.nome)}<br><span class="apoio">${esc(nomeBloco(x.bloco))}</span>${estado === 'certa' ? ' <span class="visual-oculto">(continuação certa)</span>' : estado === 'errada' ? ' <span class="visual-oculto">(sua escolha, errada)</span>' : ''}</span></button>`;
      }).join('')}
    </div>
    ${respondido ? `
      <div class="explicacao ${acertou ? '' : 'errou'}" role="status">
        ${acertou ? `<div class="tit">${ICONES.check}Certo</div>${esc(certa.nome)}: ${esc(certa.objetivo ?? '')}`
          : `<div class="tit">${ICONES.x}A cadeia quebrou aqui</div>Quando o parceiro reage assim, a continuação de ${esc(t.nome)} é <strong>${esc(certa.nome)}</strong>. ${esc(certa.objetivo ?? '')}`}
      </div>
      ${acertou ? '' : `<button type="button" class="botao secundario largo mt-3" data-revisar="${t.id}">Revisar ${esc(t.nome)} (opcional)</button>`}
      <button type="button" class="botao largo alto mt-3" data-seguir>${proximoTexto(acertou)}</button>` : ''}`;
  ligarSair(el, irPara);
  el.querySelectorAll('[data-op]').forEach((b) => b.addEventListener('click', () => {
    jogo.escolha = Number(b.dataset.op);
    const escolhida = elo.opcoes[jogo.escolha];
    jogo.elos.push({ de: elo.de, certa: elo.certa, escolhida, acertou: escolhida === elo.certa });
    renderCadeia(el, irPara);
    el.querySelector('[data-seguir]')?.focus();
  }));
  el.querySelector('[data-revisar]')?.addEventListener('click', () => { terminar('errou'); jogo = null; estudar('avulsa', { tecnicaId: t.id }, irPara); });
  el.querySelector('[data-seguir]')?.addEventListener('click', () => {
    const motivo = motivoFim(acertou);
    if (motivo) terminar(motivo);
    else {
      jogo.atual = elo.certa;
      jogo.elo = E.eloCadeia(elo.certa);
      jogo.escolha = null;
    }
    renderCadeia(el, irPara);
    window.scrollTo(0, 0);
    el.querySelector('.alternativa, [data-de-novo]')?.focus();
  });
}

/** A cadeia termina no erro, nos 5 elos, numa técnica sem reação do parceiro ou quando volta a uma já feita. */
function motivoFim(acertou) {
  if (!acertou) return 'errou';
  if (jogo.elos.length >= E.ELOS_CADEIA) return 'completa';
  const prox = jogo.elo.certa;
  if (!E.podeSerElo(tecnica(prox))) return 'fim-de-linha';
  if (jogo.elos.some((l) => l.de === prox)) return 'voltou';
  return null;
}
function proximoTexto(acertou) {
  return motivoFim(acertou) ? 'Ver resultado' : 'Próximo elo';
}

function terminar(motivo) {
  if (jogo.partida) return;
  jogo.fim = true;
  jogo.motivo = motivo;
  jogo.partida = E.registrarCadeia({ inicio: jogo.inicio, elos: jogo.elos });
}

function renderFim(el, irPara) {
  const certos = jogo.partida.acertos;
  const novoRecorde = certos > jogo.recordeAntes;
  const errado = jogo.elos.find((l) => !l.acertou);
  const frase = {
    completa: `Cadeia completa: ${E.ELOS_CADEIA} elos seguidos.`,
    'fim-de-linha': `Fim de linha: ${esc(tecnica(jogo.elo.certa)?.nome ?? '')} não tem reação do parceiro para continuar.`,
    voltou: 'A cadeia voltou a uma técnica que você já fez.',
    errou: 'A cadeia quebrou num elo.',
  }[jogo.motivo];
  el.innerHTML = `
    ${cabecalho()}
    <section class="resultado" aria-label="Resultado da cadeia">
      <div class="placar">${certos}<span class="de">/${E.ELOS_CADEIA}</span></div>
      <div class="frase">
        <p><strong>${novoRecorde ? 'Novo recorde!' : `Recorde: ${E.recordeCadeia()} elos`}</strong></p>
        <p class="apoio">${frase}</p>
      </div>
    </section>
    <ol class="lista cadeia-elos">${jogo.elos.map((l) => `<li class="item"><span class="marca-txt ${l.acertou ? 'ok' : 'nao'}">${l.acertou ? ICONES.check : ICONES.x}</span>
      <span class="corpo"><span class="nome">${esc(tecnica(l.de).nome)} → ${esc(tecnica(l.certa).nome)}</span>${l.acertou ? '' : `<br><span class="meta">Você escolheu ${esc(tecnica(l.escolhida)?.nome ?? '')}</span>`}</span></li>`).join('')}</ol>
    <p class="apoio">Treino livre: não contou para a meta do dia nem para a sequência.</p>
    <div class="grade-2">
      ${errado ? `<button type="button" class="botao secundario" data-revisar="${errado.de}">Revisar ${esc(tecnica(errado.de).nome)}</button>` : '<a class="botao discreto" href="#/estudar">Estudar</a>'}
      <button type="button" class="botao fita" data-de-novo>Jogar de novo</button>
    </div>`;
  ligarSair(el, irPara);
  el.querySelector('[data-revisar]')?.addEventListener('click', (e) => { jogo = null; estudar('avulsa', { tecnicaId: e.currentTarget.dataset.revisar }, irPara); });
  el.querySelector('[data-de-novo]').addEventListener('click', () => {
    jogo = novoJogo();
    renderCadeia(el, irPara);
    window.scrollTo(0, 0);
    el.querySelector('.alternativa')?.focus();
  });
}
