// Efeito dominó: a mesa mostra onde a luta está e o aluno escolhe a peça que começa ali.
import * as D from '../jogos/domino.js';
import { posicao, serveNoFoco, tecnica } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { desenhoPosicaoHtml, esc, ICONES, montarDesenhos } from '../nucleo/ui.js';
import { alternativasHtml } from './principio.js';

let jogo = null, bateu = false;
const serve = (t) => serveNoFoco(t, E.obter().config.foco);
const n = (x, um, varios) => `${x} ${x === 1 ? um : varios}`;

const peca = ({ id, defendida }, nova = false) => {
  const t = tecnica(id);
  return `<li class="peca${nova ? ' nova' : ''}${D.finaliza(t) ? ' final' : ''}"><strong>${esc(t.nome)}</strong>
    <span class="metades"><span>${esc(t.posicao_partida)}</span><span>${defendida ? 'Ele defendeu' : esc(t.posicao_chegada)}</span></span></li>`;
};

export function renderDomino(el) {
  if (!jogo) { inicio(el); return; }
  if (jogo.fim) { fim(el); return; }
  mesa(el);
}

function focar(el) {
  window.scrollTo(0, 0);
  const erro = el.querySelector('.explicacao.errou');
  if (erro) erro.tabIndex = -1;
  (erro ?? el.querySelector('[data-foco]'))?.focus({ preventScroll: true });
}

function inicio(el) {
  const r = E.obter().jogos.domino;
  el.innerHTML = `<div class="jogar domino">
    <a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>
    <h2 class="titulo-tela" tabindex="-1" data-foco>Efeito dominó</h2>
    <p>Monte a maior corrente de técnicas. Cada peça precisa <strong>começar onde a anterior terminou</strong>.</p>
    <ul class="regras-luta">
      <li>Cada peça vale 1 ponto. Finalização vale mais ${D.BONUS} e abre outra luta na mesma corrente.</li>
      <li>Às vezes ele defende. Aí só serve a continuação certa.</li>
      <li>São ${D.VIDAS} erros por corrente, e as peças ficam mais difíceis.</li>
    </ul>
    ${r ? `<p class="linha"><span class="num num-m">${r.pontos}</span><span class="apoio">pontos é o seu recorde, com ${n(r.pecas, 'peça', 'peças')}</span></p>` : ''}
    <button type="button" class="botao fita largo alto" data-comecar>Começar</button>
    <p class="apoio">Treino livre: não conta para a meta do dia nem para as revisões.</p>
  </div>`;
  el.querySelector('[data-comecar]').addEventListener('click', () => comecar(el));
}

function comecar(el) {
  jogo = D.novoJogo(Date.now(), serve);
  bateu = false;
  renderDomino(el);
  focar(el);
}

function retorno({ id, ok, defesa, pos }) {
  const t = tecnica(id);
  if (ok) return `<div class="explicacao" role="status"><div class="tit">${ICONES.check}Encaixou${D.finaliza(t) ? ` e finalizou: mais ${D.BONUS} pontos` : ''}</div></div>`;
  return `<div class="explicacao errou" role="status"><div class="tit">${ICONES.x}Não encaixa</div>${defesa
    ? `Depois dessa defesa, a continuação de ${esc(tecnica(defesa).nome)} é <strong>${esc(tecnica(tecnica(defesa).continuacao).nome)}</strong>. A luta segue da mesma posição.`
    : `<strong>${esc(t.nome)}</strong> começa em ${esc(t.posicao_partida)}, e a luta estava em ${esc(posicao(pos).nome)}.`}</div>`;
}

function mesa(el) {
  const j = jogo, p = posicao(j.pos), defesa = j.fase === 'defesa', ultimas = j.corrente.slice(defesa ? -1 : -2), u = j.ultima;
  const pergunta = defesa ? 'Qual é a sua continuação?' : 'Qual peça começa aqui?';
  el.innerHTML = `<div class="jogar domino">
    <header class="cab-analise"><button type="button" class="voltar" data-parar>${ICONES.voltar}${j.corrente.length ? 'Parar aqui' : 'Sair'}</button>
      <span class="apoio onde">${n(D.pontos(j), 'ponto', 'pontos')}</span>
      <span class="vidas" role="img" aria-label="${n(j.vidas, 'erro restante', 'erros restantes')}">${Array.from({ length: D.VIDAS }, (_, i) => `<i class="${i < j.vidas ? 'cheia' : ''}"></i>`).join('')}</span></header>
    ${u ? retorno(u) : ''}
    ${ultimas.length ? `<ol class="corrente" aria-label="Últimas peças">${ultimas.map((x, i) => peca(x, u?.ok && i === ultimas.length - 1)).join('')}</ol>` : ''}
    <section class="lugar" aria-labelledby="t-lugar">${desenhoPosicaoHtml(p.id)}
      <div><p class="apoio sem-margem">${j.voltou && j.corrente.length ? 'Outra luta, na mesma corrente' : 'A luta está em'}</p><h2 id="t-lugar" tabindex="-1" data-foco>${esc(p.nome)}</h2></div></section>
    ${defesa ? `<p class="sinais-defesa"><strong>Ele defendeu ${esc(tecnica(j.reacao).nome)}:</strong> ${esc(tecnica(j.reacao).reacao_parceiro)}.</p>` : ''}
    <h3>${pergunta}</h3>
    ${alternativasHtml(j.opcoes.map((id) => ({ id, texto: tecnica(id).nome })), '', null, pergunta)}
  </div>`;
  montarDesenhos(el);
  el.querySelectorAll('[data-op]').forEach((b) => b.addEventListener('click', () => {
    jogo = D.jogar(jogo, b.dataset.op, serve);
    if (jogo.fim) guardar();
    renderDomino(el);
    focar(el);
  }));
  el.querySelector('[data-parar]').addEventListener('click', () => {
    if (jogo.corrente.length || jogo.erros.length) { jogo = { ...jogo, fim: 'parou' }; guardar(); } else jogo = null;
    renderDomino(el);
    focar(el);
  });
}

function guardar() { bateu = E.registrarDomino({ pontos: D.pontos(jogo), pecas: jogo.corrente.length }); }

function fim(el) {
  const j = jogo, f = D.finalizacoes(j), rever = [...new Set(j.erros)], recorde = E.obter().jogos.domino;
  el.innerHTML = `<div class="jogar domino">
    <a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>
    <h2 class="titulo-tela" tabindex="-1" data-foco>${n(D.pontos(j), 'ponto', 'pontos')}</h2>
    <p>${bateu ? '<span class="selo sol">Novo recorde</span> ' : ''}${n(j.corrente.length, 'peça', 'peças')} na corrente${f ? ` e ${n(f, 'finalização', 'finalizações')}` : ''}.${!bateu && recorde ? ` Seu recorde é ${recorde.pontos}.` : ''}</p>
    <div class="linha"><button type="button" class="botao fita alto" data-outra>Montar outra</button></div>
    ${j.corrente.length ? `<h3>Sua corrente</h3><ol class="corrente caindo">${j.corrente.map((x) => peca(x)).join('')}</ol>` : ''}
    ${rever.length ? `<h3>Para rever</h3><ul class="lista">${rever.map((id) => `<li><a class="item" href="#/tecnica/${esc(id)}"><span class="corpo"><span class="nome">${esc(tecnica(id).nome)}</span><br><span class="meta">Começa em ${esc(tecnica(id).posicao_partida)}</span></span><span class="seta">${ICONES.seta}</span></a></li>`).join('')}</ul>` : ''}
  </div>`;
  el.querySelectorAll('.caindo .peca').forEach((x, i) => x.style.setProperty('--i', Math.min(i, 14)));
  el.querySelector('[data-outra]').addEventListener('click', () => comecar(el));
}
