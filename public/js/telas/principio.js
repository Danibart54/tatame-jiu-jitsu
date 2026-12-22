// Princípio secreto: três técnicas, um princípio em comum e, depois, uma quarta técnica que usa o mesmo.
import { base, nomePrincipio, tecnica } from '../nucleo/dados.js';
import { hoje } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { pistas, rodada } from '../jogos/principio-secreto.js';
import { esc, ICONES } from '../nucleo/ui.js';

let jogo = null; // { dia (null na rodada extra), r, e1, e2 }
const novo = (chave, dia = null) => ({ dia, r: rodada(base.tecnicas, base.principios, chave), e1: null, e2: null });

/** Alternativas no padrão do quiz. opcoes: [{ id, texto, sub? }]; escolha null = ainda sem resposta. */
export function alternativasHtml(opcoes, certa, escolha, titulo) {
  const feito = escolha !== null;
  return `<div class="alternativas${feito ? ' respondida' : ''}" role="group" aria-label="${esc(titulo)}">${opcoes.map(({ id, texto, sub }, i) => {
    const estado = !feito ? '' : id === certa ? 'certa' : id === escolha ? 'errada' : '';
    const letra = estado === 'certa' ? ICONES.check : estado === 'errada' ? ICONES.x : 'ABCD'[i];
    return `<button type="button" class="alternativa" data-op="${esc(id)}" ${feito ? 'disabled' : ''} data-estado="${estado}">
      <span class="letra">${letra}</span><span>${esc(texto)}${sub ? `<br><span class="apoio">${esc(sub)}</span>` : ''}${estado === 'certa' ? ' <span class="visual-oculto">(certa)</span>' : estado === 'errada' ? ' <span class="visual-oculto">(sua escolha, errada)</span>' : ''}</span></button>`;
  }).join('')}</div>`;
}

export function renderPrincipio(el) {
  const dia = hoje();
  if (!jogo || (jogo.dia && jogo.dia !== dia)) jogo = novo(dia, dia);
  const { r } = jogo;
  if (!r) { el.innerHTML = '<p class="vazio">Sem rodada para hoje.</p>'; return; }
  const p = base.principios.find((x) => x.id === r.principio);
  const certo1 = jogo.e1 === r.principio, certo2 = jogo.e2 === r.quarta;
  const quarta = tecnica(r.quarta);
  const carta = (id) => {
    const t = tecnica(id);
    return `<li><strong>${esc(t.nome)}</strong><span class="apoio">${esc(t.posicao_partida)}</span>${pistas(t).map((x) => `<span>${esc(x)}</span>`).join('')}
      ${jogo.e1 && t.ancora_memoria ? `<span class="segredo">${esc(t.ancora_memoria)}</span>` : ''}</li>`;
  };
  el.innerHTML = `<div class="jogar">
    <a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>
    <h2 class="titulo-tela">Princípio secreto</h2>
    <p>As três parecem diferentes, mas funcionam pela mesma ideia.</p>
    <ul class="trio">${r.tecnicas.map(carta).join('')}</ul>
    <h3>O que elas têm em comum?</h3>
    <div data-um>${alternativasHtml(r.opcoes.map((id) => ({ id, texto: nomePrincipio(id) })), r.principio, jogo.e1, 'O que elas têm em comum?')}</div>
    ${jogo.e1 ? `<div class="explicacao ${certo1 ? '' : 'errou'}" role="status"><div class="tit">${certo1 ? `${ICONES.check}Isso mesmo` : `${ICONES.x}Não foi dessa vez`}</div><strong>${esc(p.nome)}</strong>: ${esc(p.descricao)}</div>
      <h3 tabindex="-1" data-foco>Qual destas também depende disso?</h3>
      <div data-dois>${alternativasHtml(r.candidatas.map((id) => ({ id, texto: tecnica(id).nome, sub: tecnica(id).posicao_partida })), r.quarta, jogo.e2, 'Qual destas também depende disso?')}</div>` : ''}
    ${jogo.e2 ? `<div class="explicacao ${certo2 ? '' : 'errou'}" role="status"><div class="tit">${Number(certo1) + Number(certo2)} de 2</div>${esc(quarta.nome)}: ${esc(quarta.ancora_memoria ?? quarta.objetivo)}</div>
      <div class="linha mt-3"><a class="botao secundario" href="#/tecnica/${esc(r.quarta)}">Ver a técnica</a><button type="button" class="botao fita" data-outra>Jogar outra</button></div>
      <p class="apoio">Só a primeira rodada do dia fica guardada. Treino livre: não conta para a meta.</p>` : ''}
  </div>`;
  const ligar = (lugar, responder) => el.querySelectorAll(`${lugar} [data-op]`).forEach((b) => b.addEventListener('click', () => {
    responder(b.dataset.op);
    renderPrincipio(el);
    const alvo = el.querySelector('[data-outra]') ?? el.querySelector('[data-foco]');
    alvo?.focus({ preventScroll: true });
    alvo?.scrollIntoView({ block: 'center' });
  }));
  ligar('[data-um]', (x) => { jogo.e1 = x; });
  ligar('[data-dois]', (x) => {
    jogo.e2 = x;
    if (jogo.dia) E.registrarPrincipio(jogo.dia, Number(certo1) + Number(x === r.quarta));
  });
  el.querySelector('[data-outra]')?.addEventListener('click', () => { jogo = novo('livre-' + Date.now()); renderPrincipio(el); window.scrollTo(0, 0); });
}
