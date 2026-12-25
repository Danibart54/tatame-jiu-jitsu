// Sombra, Três segundos antes e Onde está o peso?: ler a posição, o movimento e os apoios. Tudo com botões; nada de arrastar.
import { desenhar, interpolar } from '../jogos/boneco.js';
import { base, tecnica } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import * as L from '../jogos/leitura.js';
import { esc, ICONES } from '../nucleo/ui.js';

const TEMPO_SOMBRA = 2000, TEMPO_QUADRO = 900;
const AZUIS = ['#285c96', '#6484a5', '#0b274c', '#fffdf9'], AMARELOS = ['#ffc72e', '#d9a81a', '#5c4700'];
let banco = null;
let jogo = null; // { tipo, lista, i, certas, etapa, ... }
let animacao = 0, relogio = 0;

export const renderSombra = (el) => iniciar(el, 'sombra');
export const renderAntes = (el) => iniciar(el, 'antes');
export const renderPeso = (el) => iniciar(el, 'peso');

const NOMES = { sombra: 'Sombra', antes: 'Três segundos antes', peso: 'Onde está o peso?' };
const topo = (onde) => `<header class="cab-analise"><a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a><span class="apoio onde">${onde}</span></header>`;
const parar = () => { cancelAnimationFrame(animacao); clearTimeout(relogio); };
const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function iniciar(el, tipo) {
  parar();
  if (banco) { abrir(el, tipo); return; }
  el.innerHTML = `<div class="jogar">${topo('')}<p role="status">Carregando os bonecos…</p></div>`;
  const lugar = el.firstElementChild;
  fetch('data/bonecos.json').then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then((b) => {
    banco = b;
    if (lugar.isConnected) abrir(el, tipo);
  }).catch(() => {
    if (!lugar.isConnected) return;
    lugar.querySelector('[role=status]').textContent = 'Não deu para carregar os bonecos. Confira a internet.';
    lugar.insertAdjacentHTML('beforeend', '<button type="button" class="botao secundario">Tentar de novo</button>');
    lugar.querySelector('button').onclick = () => iniciar(el, tipo);
  });
}

function abrir(el, tipo) {
  const feitos = E.obter().jogos.leitura;
  const lista = { sombra: () => L.rodadaSombra(banco, base.posicoes, feitos, Date.now()), antes: () => L.rodadaAntes(banco, feitos, Date.now()), peso: () => L.rodadaPeso(banco, feitos, Date.now()) }[tipo]();
  jogo = { tipo, lista, i: 0, certas: 0, rever: [] };
  if (!lista.length) { el.innerHTML = `<div class="jogar">${topo('')}<h2>${NOMES[tipo]}</h2><p class="vazio">Ainda não há poses para este jogo. Atualize o app.</p></div>`; return; }
  pergunta(el);
}

const cabeca = (texto) => `${topo(`${jogo.i + 1} de ${jogo.lista.length}`)}<h2 class="titulo-tela" tabindex="-1" data-foco>${NOMES[jogo.tipo]}</h2>${texto}`;
const chao = '<path fill="var(--superficie-2)" d="M-200 286H900V900H-200Z"/>';
function pergunta(el) { ({ sombra: perguntaSombra, antes: perguntaAntes, peso: perguntaPeso })[jogo.tipo](el); }

/** Grava o resultado, mostra a explicação e oferece o próximo. */
function fechar(el, acertou, titulo, texto) {
  const x = jogo.lista[jogo.i], ultimo = jogo.i === jogo.lista.length - 1;
  if (acertou) jogo.certas++;
  else if (x.tecnica_id) jogo.rever.push(x.tecnica_id);
  E.registrarLeitura(x.id, acertou);
  el.querySelector('[data-retorno]').innerHTML = `<div class="explicacao ${acertou ? '' : 'errou'}"><div class="tit">${acertou ? ICONES.check : ICONES.x}${esc(titulo)}</div>${texto}</div>`;
  el.querySelector('[data-acoes]').innerHTML = `<button type="button" class="botao fita largo alto" data-seguir>${ultimo ? 'Ver resultado' : 'Próximo'}</button>`;
  const seguir = el.querySelector('[data-seguir]');
  seguir.onclick = () => {
    parar();
    if (ultimo) { fim(el); return; }
    jogo.i++;
    pergunta(el);
    window.scrollTo(0, 0);
    el.querySelector('[data-foco]').focus({ preventScroll: true });
  };
  seguir.focus({ preventScroll: true });
  seguir.scrollIntoView({ block: 'nearest' });
}

/* ---------- Sombra ---------- */
function silhueta(pose) {
  return desenhar(pose).replace(/<path[^>]*stroke-dasharray[^>]*>/g, '')
    .replace(/#[0-9a-f]{6}/g, (c) => (AZUIS.includes(c) ? '#4f88c6' : AMARELOS.includes(c) ? '#d9ae00' : c));
}

function perguntaSombra(el) {
  const x = jogo.lista[jogo.i];
  Object.assign(jogo, { posicao: null, vantagem: null });
  el.innerHTML = `<div class="jogar leitura">
    ${cabeca('<p class="apoio">A sombra aparece por 2 segundos. Diga que posição é e quem está em vantagem. Você é o azul.</p>')}
    <div class="cena"><svg viewBox="${L.recorte(x.pose)}" role="img" aria-label="Silhueta de dois corpos" data-cena></svg><button type="button" class="botao fita alto" data-ver>Mostrar a sombra</button></div>
    <div data-perguntas hidden>
      <h3 id="q-posicao">Que posição é?</h3>
      <div class="respostas" role="group" aria-labelledby="q-posicao" data-grupo="posicao">${x.opcoes.map((o) => `<button type="button" class="botao discreto" data-valor="${esc(o)}">${esc(o)}</button>`).join('')}</div>
      <h3 id="q-vantagem">Quem está em vantagem?</h3>
      <div class="respostas" role="group" aria-labelledby="q-vantagem" data-grupo="vantagem">${Object.entries(L.VANTAGENS).map(([k, n]) => `<button type="button" class="botao discreto" data-valor="${k}">${n}</button>`).join('')}</div>
    </div>
    <div data-retorno role="status"></div><div class="mt-3" data-acoes></div></div>`;
  const cena = el.querySelector('[data-cena]'), ver = el.querySelector('[data-ver]');
  const mostrar = () => {
    clearTimeout(relogio);
    cena.innerHTML = silhueta(x.pose);
    ver.hidden = true;
    relogio = setTimeout(() => {
      if (!cena.isConnected || jogo.vantagem && jogo.posicao) return;
      cena.innerHTML = '';
      ver.textContent = 'Ver de novo';
      ver.className = 'botao discreto';
      ver.hidden = false;
      el.querySelector('[data-perguntas]').hidden = false;
    }, TEMPO_SOMBRA);
  };
  ver.onclick = mostrar;
  if (jogo.i) mostrar();
  el.querySelectorAll('[data-grupo]').forEach((g) => {
    const botoes = [...g.querySelectorAll('button')], qual = g.dataset.grupo;
    botoes.forEach((b) => {
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => {
        jogo[qual] = b.dataset.valor;
        botoes.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
        if (jogo.posicao && jogo.vantagem) respostaSombra(el, x);
      };
    });
  });
}

function respostaSombra(el, x) {
  parar();
  el.querySelector('[data-ver]').hidden = true;
  el.querySelector('[data-cena]').innerHTML = chao + desenhar(x.pose);
  const certos = { posicao: x.certa, vantagem: x.vantagem };
  for (const [k, certo] of Object.entries(certos)) el.querySelectorAll(`[data-grupo="${k}"] button`).forEach((b) => marcar(b, b.dataset.valor === certo, b.dataset.valor === jogo[k]));
  const p = jogo.posicao === x.certa, v = jogo.vantagem === x.vantagem;
  const motivo = { voce: 'Você controla: sua vez de estabilizar e atacar.', parceiro: 'Ele controla: primeiro proteja, depois saia.', igual: 'Na guarda os dois têm jogo: quem está por baixo raspa e finaliza, quem está por cima passa.' }[x.vantagem];
  fechar(el, p && v, p && v ? 'Leitura certa' : p ? 'A posição está certa, a vantagem não' : v ? 'A vantagem está certa, a posição não' : 'Ainda não', `<strong>${esc(x.posicao.nome)}.</strong> ${motivo}`);
}

function marcar(b, certo, escolhido) {
  b.disabled = true;
  if (!certo && !escolhido) return;
  b.classList.add(certo ? 'certo' : 'errado');
  b.insertAdjacentHTML('beforeend', `<span class="marca-resposta">${certo ? ICONES.check : ICONES.x}<span class="visual-oculto">${certo ? 'certa' : 'sua resposta'}</span></span>`);
}

/* ---------- Três segundos antes ---------- */
function perguntaAntes(el) {
  const x = jogo.lista[jogo.i], t = tecnica(x.tecnica_id);
  const quadros = banco.sequencias.find((s) => s.tecnica_id === x.tecnica_id).quadros.map((q) => banco.poses[q.pose]);
  const inicio = Math.max(0, x.para - 1);
  el.innerHTML = `<div class="jogar leitura">
    ${cabeca(`<p class="sem-margem"><strong>${esc(t.nome)}</strong> · passo ${x.passo + 1} de ${t.passos.length}</p><p class="apoio">O movimento congela. Escolha o que vem agora. Você é o azul.</p>`)}
    <div class="cena"><svg viewBox="${L.recorte(...quadros.slice(inicio, x.ate + 1))}" role="img" aria-label="Você de azul e o parceiro de amarelo" data-cena></svg></div>
    <p class="sem-margem" data-passo>${esc(t.passos[x.passo])}.</p>
    <h3 id="q-antes">O que vem agora?</h3>
    <div class="opcoes-pose" role="group" aria-labelledby="q-antes">${x.opcoes.map((o, i) => `<button type="button" data-opcao="${i}"><svg viewBox="${L.recorte(banco.poses[o.pose])}" aria-hidden="true">${desenhar(banco.poses[o.pose])}</svg><span>Opção ${'ABC'[i]}</span></button>`).join('')}</div>
    <div data-retorno role="status"></div><div class="mt-3" data-acoes></div></div>`;
  const cena = el.querySelector('[data-cena]');
  tocar(cena, quadros, inicio, x.para);
  el.querySelectorAll('[data-opcao]').forEach((b) => { b.onclick = () => {
    const o = x.opcoes[b.dataset.opcao], acertou = o.tipo === 'certo';
    el.querySelectorAll('[data-opcao]').forEach((c) => marcar(c, x.opcoes[c.dataset.opcao].tipo === 'certo', c === b));
    const motivo = { certo: '', erro: `Você escolheu o erro comum. ${esc(t.erro_comum.replace(/\.$/, ''))}. `, outra: 'Essa pose é de outro momento da luta. ' }[o.tipo];
    fechar(el, acertou, acertou ? 'Você viu antes' : 'Não é o próximo passo', `${motivo}<strong>Passo ${x.proximo + 1}:</strong> ${esc(t.passos[x.proximo])}. <a href="#/tecnica/${esc(t.id)}">Ver a técnica</a>`);
    tocar(cena, quadros, x.para, x.ate);
  }; });
}

/* ---------- Onde está o peso? ---------- */
function perguntaPeso(el) {
  const x = jogo.lista[jogo.i], t = tecnica(x.tecnica_id), quadros = [x.pose, ...(x.depois ?? [])].map((id) => banco.poses[id]);
  el.innerHTML = `<div class="jogar leitura">
    ${cabeca(`<p class="sem-margem"><strong>${esc(t.nome)}</strong></p><p class="apoio">Toque no ponto do corpo. Você é o azul.</p>`)}
    <h3 id="q-peso">${esc(x.pergunta)}</h3>
    <div class="cena"><svg viewBox="${L.recorte(...quadros)}" role="img" aria-label="Você de azul e o parceiro de amarelo"><g data-cena></g><g data-pontos aria-hidden="true">${x.pontos.map((p, i) => `<g class="ponto-peso" data-ponto="${p}" transform="translate(${L.lugarPonto(quadros[0], p).map(Math.round).join(' ')})"><circle class="toque" r="30"/><circle class="marca" r="17"/><text text-anchor="middle" dy="7">${i + 1}</text></g>`).join('')}</g></svg></div>
    <div class="respostas" role="group" aria-labelledby="q-peso">${x.pontos.map((p, i) => `<button type="button" class="botao discreto" data-valor="${p}">${i + 1} · ${esc(L.nomePonto(p))}</button>`).join('')}</div>
    <div data-retorno role="status"></div><div class="mt-3" data-acoes></div></div>`;
  const cena = el.querySelector('[data-cena]');
  tocar(cena, quadros, 0, 0);
  let respondida = false;
  const responder = (ponto) => {
    if (respondida) return;
    respondida = true;
    const acertou = ponto === x.certo;
    el.querySelectorAll('[data-valor]').forEach((b) => marcar(b, b.dataset.valor === x.certo, b.dataset.valor === ponto));
    el.querySelectorAll('[data-ponto]').forEach((g) => { if (g.dataset.ponto === x.certo) g.classList.add('certo'); else g.remove(); });
    fechar(el, acertou, acertou ? 'É aí mesmo' : `O ponto é: ${L.nomePonto(x.certo).toLowerCase()}`, `${esc(x.porque)} <a href="#/tecnica/${esc(t.id)}">Ver a técnica</a>`);
    if (quadros.length === 1) return;
    relogio = setTimeout(() => { el.querySelector('[data-pontos]')?.remove(); tocar(cena, quadros, 0, quadros.length - 1); }, 900);
  };
  el.querySelectorAll('[data-valor]').forEach((b) => { b.onclick = () => responder(b.dataset.valor); });
  el.querySelectorAll('[data-ponto]').forEach((g) => { g.onclick = () => responder(g.dataset.ponto); });
}

function tocar(cena, quadros, de, ate) {
  parar();
  const pintar = (pose) => { cena.innerHTML = chao + desenhar(pose); };
  if (parado() || de === ate) { pintar(quadros[ate]); return; }
  const comeco = performance.now();
  const passo = (agora) => {
    if (!cena.isConnected) return;
    const v = Math.min(ate, de + Math.max(0, agora - comeco) / TEMPO_QUADRO), i = Math.floor(v), u = v - i;
    pintar(interpolar(quadros[i], quadros[Math.min(ate, i + 1)], u * u * (3 - 2 * u)));
    if (v < ate) animacao = requestAnimationFrame(passo);
  };
  passo(comeco);
}

function fim(el) {
  const { tipo, certas, lista } = jogo, rever = [...new Set(jogo.rever)];
  el.innerHTML = `<div class="jogar">${topo('Fim da rodada')}
    <section class="cartao"><h2 tabindex="-1" data-foco>${certas} de ${lista.length} ${certas === 1 ? 'certa' : 'certas'}</h2>
      <p class="apoio sem-margem">O que você errou volta antes nas próximas rodadas. Treino livre: não conta para a meta.</p></section>
    ${rever.length ? `<h3>Rever o movimento</h3><ul class="lista">${rever.map((id) => `<li><a class="item" href="#/tecnica/${esc(id)}"><span class="corpo"><span class="nome">${esc(tecnica(id).nome)}</span></span><span class="seta">${ICONES.seta}</span></a></li>`).join('')}</ul>` : ''}
    <div class="linha mt-3"><button type="button" class="botao fita" data-outra>Outra rodada</button><a class="botao discreto" href="#/jogar">Voltar a Jogar</a></div></div>`;
  el.querySelector('[data-outra]').onclick = () => { abrir(el, tipo); window.scrollTo(0, 0); };
  window.scrollTo(0, 0);
  el.querySelector('[data-foco]').focus({ preventScroll: true });
}
