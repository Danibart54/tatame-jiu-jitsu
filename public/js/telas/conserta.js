// Congela e conserta: achar a parte errada e arrastar até o lugar. Dedo, botões ou teclado.
import { interpolar } from '../jogos/boneco.js';
import { pintarCena } from '../jogos/vista3d.js';
import * as C from '../jogos/conserta.js';
import { tecnica } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { esc, ICONES } from '../nucleo/ui.js';

let jogo = null; // { filtro, lista, i, resultados, pose, ativo, tentativas, fim }
let banco = null;
let animacao = 0;
const PASSO = 10;
const SETAS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function renderConserta(el, param = '') {
  cancelAnimationFrame(animacao);
  if (banco) { abrir(el, param); return; }
  el.innerHTML = `<div class="jogar">${topo('')}<p role="status">Carregando os bonecos…</p></div>`;
  const lugar = el.firstElementChild;
  fetch('data/bonecos.json').then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then((b) => {
    banco = b;
    if (lugar.isConnected) abrir(el, param);
  }).catch(() => {
    if (!lugar.isConnected) return;
    lugar.querySelector('[role=status]').textContent = 'Não deu para carregar os bonecos. Confira a internet.';
    lugar.insertAdjacentHTML('beforeend', '<button type="button" class="botao secundario">Tentar de novo</button>');
    lugar.querySelector('button').onclick = () => renderConserta(el, param);
  });
}

const topo = (onde) => `<header class="cab-analise"><a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a><span class="apoio onde">${onde}</span></header>`;

function abrir(el, param) {
  if (!jogo || jogo.fim || jogo.filtro !== param) {
    const lista = C.montarRodada(banco.consertos ?? [], E.obter().jogos.consertos, Date.now(), param);
    jogo = { filtro: param, lista, i: 0, resultados: [], fim: false };
    preparar();
  }
  if (!jogo.lista.length) { el.innerHTML = `<div class="jogar">${topo('')}<h2>Congela e conserta</h2><p class="vazio">Esta técnica ainda não tem exercício.</p></div>`; jogo = null; return; }
  tela(el);
}

const atual = () => jogo.lista[jogo.i];
function preparar() {
  const x = atual();
  if (x) Object.assign(jogo, { pose: C.poseErrada(x, banco.poses), ativo: null, mexeu: false, tentativas: 0, resultado: null });
}

function tela(el) {
  const x = atual(), t = tecnica(x.tecnica_id), cima = x.vista === 'cima';
  const numero = (i) => i + 1;
  el.innerHTML = `<div class="jogar conserta">
    ${topo(`${jogo.i + 1} de ${jogo.lista.length}`)}
    <h2 class="titulo-tela" tabindex="-1" data-foco>Congela e conserta</h2>
    <p class="sem-margem"><strong>${esc(t.nome)}</strong> · passo ${x.passo + 1} de ${t.passos.length}${cima ? ' · vista de cima' : ''}</p>
    <p class="apoio" id="ajuda-conserta">Uma parte do seu corpo (azul) está no lugar errado. Ache qual é e arraste até o certo.</p>
    <div class="cena-conserta"><canvas aria-hidden="true" data-corpos></canvas><svg viewBox="0 0 640 404" tabindex="0" role="application" aria-label="Bonecos: use as setas para mover a parte escolhida" aria-describedby="ajuda-conserta" data-cena>
      <g data-pontos>${x.pontos.map((p, i) => `<g class="ponto" data-ponto="${p}"><circle class="toque" r="42"/><circle class="marca" r="17"/><text text-anchor="middle" dy="7">${numero(i)}</text></g>`).join('')}</g>
    </svg></div>
    <div class="chips" role="group" aria-label="Parte do corpo">${x.pontos.map((p, i) => `<button type="button" class="chip" data-escolher="${p}" aria-pressed="false">${numero(i)} · ${C.PONTOS[p]}</button>`).join('')}</div>
    <div class="ajuste" role="group" aria-label="Mover a parte escolhida">
      ${[['ArrowLeft', '←', 'esquerda'], ['ArrowUp', '↑', 'cima'], ['ArrowDown', '↓', 'baixo'], ['ArrowRight', '→', 'direita']].map(([k, s, n]) => `<button type="button" class="botao discreto" data-seta="${k}" aria-label="Mover para ${n}" disabled>${s}</button>`).join('')}
    </div>
    <div data-retorno role="status"></div>
    <div class="linha mt-3" data-acoes></div>
  </div>`;
  const cena = el.querySelector('[data-cena]');
  const mexer = (dx, dy) => {
    const p = C.projecao(x.vista)(C.lugar(jogo.pose, jogo.ativo));
    levar(el, [p[0] + dx, p[1] + dy]);
  };
  el.querySelectorAll('[data-escolher]').forEach((b) => b.addEventListener('click', () => escolher(el, b.dataset.escolher)));
  el.querySelectorAll('[data-seta]').forEach((b) => b.addEventListener('click', () => mexer(...SETAS[b.dataset.seta].map((v) => v * PASSO))));
  cena.addEventListener('keydown', (e) => {
    const n = Number(e.key);
    if (!jogo.resultado && n >= 1 && n <= x.pontos.length) { escolher(el, x.pontos[n - 1]); return; }
    if (!SETAS[e.key] || !jogo.ativo || jogo.resultado) return;
    e.preventDefault();
    mexer(...SETAS[e.key].map((v) => v * PASSO));
  });
  ligarArrasto(el, cena);
  // Mostra primeiro a vista leve. pintarCena refina a imagem após 160 ms sem interação.
  pintar(el, true);
  acoes(el);
}

function ligarArrasto(el, cena) {
  let puxando = null; // { id, folga }
  const naCena = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(cena.getScreenCTM().inverse());
    return [p.x, p.y];
  };
  const x = atual(), projetar = C.projecao(x.vista);
  cena.querySelector('[data-pontos]').addEventListener('pointerdown', (e) => {
    if (jogo.resultado || puxando) return;
    e.preventDefault();
    const m = naCena(e);
    // Os alvos de toque se cruzam: vale o ponto mais perto do dedo.
    const [ponto] = x.pontos.map((p) => [p, projetar(C.lugar(jogo.pose, p))]).sort((a, b) => Math.hypot(a[1][0] - m[0], a[1][1] - m[1]) - Math.hypot(b[1][0] - m[0], b[1][1] - m[1]))[0];
    escolher(el, ponto);
    const p = projetar(C.lugar(jogo.pose, ponto));
    puxando = { id: e.pointerId, folga: [p[0] - m[0], p[1] - m[1]] };
    cena.setPointerCapture(e.pointerId);
  });
  cena.addEventListener('pointermove', (e) => {
    if (puxando?.id !== e.pointerId || jogo.resultado) return;
    const m = naCena(e);
    levar(el, [m[0] + puxando.folga[0], m[1] + puxando.folga[1]]);
  });
  for (const fim of ['pointerup', 'pointercancel', 'lostpointercapture']) cena.addEventListener(fim, (e) => { if (puxando?.id === e.pointerId) puxando = null; });
}

/** Só uma parte está errada: escolher outra devolve a anterior ao lugar em que estava. */
function escolher(el, ponto) {
  if (jogo.resultado) return;
  if (jogo.ativo !== ponto) Object.assign(jogo, { ativo: ponto, mexeu: false, pose: C.poseErrada(atual(), banco.poses) });
  el.querySelector('[data-retorno]').innerHTML = '';
  pintar(el);
  acoes(el);
}

function levar(el, [px, py]) {
  if (!jogo.ativo || jogo.resultado) return;
  const { vista } = atual();
  const alvo = [Math.max(24, Math.min(616, px)), Math.max(24, Math.min(380, py))];
  const antes = jogo.mexeu;
  jogo.pose = C.mover(jogo.pose, jogo.ativo, vista, C.desprojetar(alvo, vista, C.lugar(jogo.pose, jogo.ativo)));
  jogo.mexeu = true;
  pintar(el, true);
  if (!antes) acoes(el);
}

function pintar(el, movendo = false) {
  const x = atual(), projetar = C.projecao(x.vista), fim = !!jogo.resultado;
  const parte = { mao: 'braco', cotovelo: 'braco', joelho: 'perna', pe: 'perna' };
  const [nome, lado] = x.errado.ponto.split('_');
  const destaque = fim ? ['voce.' + (lado ? `${parte[nome]}_${lado}` : 'tronco')] : [];
  pintarCena(el.querySelector('[data-corpos]'), jogo.pose, { vista: x.vista, destaque, movendo });
  el.querySelector('[data-pontos]').style.display = fim ? 'none' : '';
  el.querySelectorAll('[data-ponto]').forEach((g) => {
    g.setAttribute('transform', `translate(${projetar(C.lugar(jogo.pose, g.dataset.ponto)).map((v) => v.toFixed(1)).join(' ')})`);
    g.classList.toggle('ativo', g.dataset.ponto === jogo.ativo);
  });
  el.querySelectorAll('[data-escolher]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.escolher === jogo.ativo)); b.disabled = fim; });
  el.querySelectorAll('[data-seta]').forEach((b) => { b.disabled = fim || !jogo.ativo; });
}

function acoes(el) {
  const lugar = el.querySelector('[data-acoes]');
  if (jogo.resultado) {
    const ultimo = jogo.i === jogo.lista.length - 1;
    lugar.innerHTML = `<button type="button" class="botao fita largo alto" data-seguir>${ultimo ? 'Ver resultado' : 'Próximo'}</button>`;
    lugar.firstElementChild.onclick = () => {
      cancelAnimationFrame(animacao);
      if (ultimo) { jogo.fim = true; telaFim(el); return; }
      jogo.i++;
      preparar();
      tela(el);
      window.scrollTo(0, 0);
      el.querySelector('[data-foco]').focus({ preventScroll: true });
    };
    return;
  }
  lugar.innerHTML = `<button type="button" class="botao fita alto" data-conferir ${jogo.mexeu ? '' : 'disabled'}>Conferir</button>
    ${jogo.tentativas ? '<button type="button" class="botao texto" data-mostrar>Mostrar o certo</button>' : ''}`;
  lugar.querySelector('[data-conferir]').onclick = () => conferir(el);
  lugar.querySelector('[data-mostrar]')?.addEventListener('click', () => encerrar(el, 'viu'));
}

function conferir(el) {
  const x = atual(), r = C.conferir(jogo.pose, x, banco.poses, jogo.mexeu ? jogo.ativo : null);
  if (r.tipo === 'nada') return;
  if (r.tipo === 'certo') { encerrar(el, jogo.tentativas ? 'tentou' : 'direto'); return; }
  jogo.tentativas++;
  if (jogo.tentativas >= C.TENTATIVAS) { encerrar(el, 'viu'); return; }
  const dica = `Neste passo: ${tecnica(x.tecnica_id).passos[x.passo]}.`;
  const faltam = C.TENTATIVAS - jogo.tentativas;
  const outra = r.tipo === 'outra';
  if (outra) Object.assign(jogo, { pose: C.poseErrada(x, banco.poses), ativo: null, mexeu: false });
  pintar(el);
  acoes(el);
  el.querySelector('[data-retorno]').innerHTML = `<div class="explicacao errou"><div class="tit">${outra ? `${ICONES.x}Essa parte já estava certa` : 'É essa parte, mas ainda não chegou'}</div>
    ${outra ? `Ela voltou para o lugar. ${esc(dica)}` : `Leve mais ${esc(r.rumo || 'um pouco')}.`} ${faltam === 1 ? 'Falta 1 tentativa.' : `Faltam ${faltam} tentativas.`}</div>`;
  el.querySelector('[data-conferir]').scrollIntoView({ block: 'nearest' });
}

function encerrar(el, resultado) {
  const x = atual(), certa = banco.poses[x.pose], de = jogo.pose;
  jogo.resultado = resultado;
  jogo.resultados.push(resultado);
  E.registrarConserto(x.id, resultado);
  const acertou = resultado !== 'viu';
  el.querySelector('[data-retorno]').innerHTML = `<div class="explicacao ${acertou ? '' : 'errou'}"><div class="tit">${acertou ? `${ICONES.check}Consertou` : 'O certo é assim'}</div>
    ${esc(x.porque)} <a href="#/tecnica/${esc(x.tecnica_id)}">Ver a técnica</a></div>`;
  acoes(el);
  const cena = el.querySelector('[data-cena]'), inicio = performance.now(), tempo = acertou ? 350 : 1100;
  const quadro = (agora) => {
    if (!cena.isConnected) return;
    const u = Math.min(1, Math.max(0, (agora - inicio) / tempo));
    jogo.pose = interpolar(de, certa, u * u * (3 - 2 * u));
    pintar(el, u < 1);
    if (u < 1) animacao = requestAnimationFrame(quadro);
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { jogo.pose = certa; pintar(el); } else quadro(inicio);
  const seguir = el.querySelector('[data-seguir]');
  seguir.focus({ preventScroll: true });
  seguir.scrollIntoView({ block: 'nearest' });
}

function telaFim(el) {
  const n = (r) => jogo.resultados.filter((x) => x === r).length;
  const feitos = E.obter().jogos.consertos;
  const total = banco.consertos.length, certos = banco.consertos.filter((x) => ['direto', 'tentou'].includes(feitos[x.id]?.resultado)).length;
  const rever = [...new Set(jogo.lista.filter((_, i) => jogo.resultados[i] === 'viu').map((x) => x.tecnica_id))];
  el.innerHTML = `<div class="jogar">${topo('Fim da rodada')}
    <section class="cartao"><h2 tabindex="-1" data-foco>${n('direto') + n('tentou')} de ${jogo.lista.length} consertados</h2>
      <p>${n('direto')} de primeira.</p>
      <p class="apoio sem-margem">No total, você já consertou ${certos} de ${total}. Treino livre: não conta para a meta.</p></section>
    ${rever.length ? `<h3>Rever o movimento</h3><ul class="lista">${rever.map((id) => `<li><a class="item" href="#/tecnica/${esc(id)}"><span class="corpo"><span class="nome">${esc(tecnica(id).nome)}</span></span><span class="seta">${ICONES.seta}</span></a></li>`).join('')}</ul>` : ''}
    <div class="linha mt-3"><button type="button" class="botao fita" data-outra>Outra rodada</button><a class="botao discreto" href="#/jogar">Voltar a Jogar</a></div></div>`;
  const { filtro } = jogo;
  el.querySelector('[data-outra]').onclick = () => { abrir(el, filtro); window.scrollTo(0, 0); };
  window.scrollTo(0, 0);
  el.querySelector('[data-foco]').focus({ preventScroll: true });
}
