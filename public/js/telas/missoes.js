import { base, tecnica } from '../nucleo/dados.js';
import { dataCurta } from '../nucleo/datas.js';
import { obter } from '../nucleo/estado.js';
import { esc } from '../nucleo/ui.js';
import { proximasMissoes, historicoMissoes, registrosMissoes } from '../regras/missoes.js';

const concluidas = itens => itens.filter(m => m.feito === m.meta).length;
const metaTexto = m => m.meta + '×';

export function montarMissoes(el) {
  const estado = obter();
  const metas = proximasMissoes(estado, base.tecnicas);
  const anteriores = historicoMissoes(estado.treinos);
  const ultima = anteriores[0];
  el.innerHTML = `<section class="cartao secao missoes-jogo" aria-labelledby="t-missoes">
    <h3 id="t-missoes">Missões do próximo treino</h3>
    ${ultima ? `<p class="apoio">${esc(dataCurta(ultima.data))} · Concluídas ${concluidas(ultima.itens)} de ${ultima.itens.length} informadas</p>` : ''}
    <ul>${metas.map(m => `<li><strong class="missoes-num">${metaTexto(m)}</strong>
      <div>${m.tecnicaId && tecnica(m.tecnicaId) ? `<a href="#/tecnica/${esc(m.tecnicaId)}">${esc(m.texto)}</a>` : esc(m.texto)}
      <span class="apoio">${esc(m.motivo)}${m.anterior ? ' · Última vez ' + esc(m.anterior) : ''}</span></div></li>`).join('')}</ul>
    <p class="apoio">Combine com o professor e respeite seus limites. Ao registrar o treino, marque quantas vezes praticou cada missão.</p>
    ${anteriores.length ? `<details><summary>Histórico de missões</summary>
      <p class="apoio">A meta de repetições usa o último resultado informado em 30 dias. Sobe quando você a alcança e diminui se faltar prática, entre uma e quatro repetições.</p>
      ${anteriores.slice(0, 10).map(t => `<h4>${esc(dataCurta(t.data))} · ${concluidas(t.itens)} de ${t.itens.length} concluídas</h4>
        <ul>${t.itens.map(m => `<li><strong>${m.feito}/${m.meta}</strong><span>${esc(m.texto)}</span></li>`).join('')}</ul>`).join('')}
      ${anteriores.length > 10 ? '<p class="apoio">Últimos dez registros. Consulte os demais no calendário.</p>' : ''}</details>` : ''}
  </section>`;
}

export function editarMissoes(el, dados) {
  const salvas = registrosMissoes(dados.missoes);
  const estado = obter();
  const treinos = estado.treinos.filter(t => !dados.id || t.id !== dados.id);
  const metas = salvas.length ? salvas : proximasMissoes({ ...estado, treinos }, base.tecnicas, dados.data);
  el.innerHTML = `<details class="placar mt-3 missoes-jogo" ${salvas.length ? 'open' : ''}>
    <summary>Missões do treino <span class="apoio" aria-live="polite" data-total-missoes></span></summary>
    <p class="apoio">Marque a meta alcançada ou indique quantas vezes praticou. Deixe em branco se preferir pular.</p>
    ${metas.map((m, i) => `<div class="missao-item"><label>
      <input type="checkbox" data-ok-missao="${i}"><span>${metaTexto(m)} · ${esc(m.texto)}</span></label>
      <div class="chips" role="group" aria-label="Repetições de ${esc(m.texto)}">
        ${Array.from({ length: m.meta + 1 }, (_, n) => `<button type="button" class="chip" data-missao="${i}" data-vezes="${n}">${n ? n + '×' : 'Não tentei'}</button>`).join('')}
      </div></div>`).join('')}
    </details>`;
  function atualizar() {
    el.querySelector('[data-total-missoes]').textContent = '· ' + concluidas(metas) + '/' + metas.length;
    el.querySelectorAll('[data-ok-missao]').forEach(c => {
      const m = metas[c.dataset.okMissao];
      c.checked = m.feito === m.meta;
      c.indeterminate = m.feito > 0 && !c.checked;
    });
    el.querySelectorAll('[data-missao]').forEach(b => {
      b.setAttribute('aria-pressed', String(metas[b.dataset.missao].feito === Number(b.dataset.vezes)));
    });
  }
  function registrar(m, vezes) {
    m.feito = m.feito === vezes ? null : vezes;
    if (metas.some(x => x.feito !== null)) dados.missoes = metas;
    else delete dados.missoes;
    atualizar();
  }
  el.addEventListener('change', ({ target }) => {
    if (!target.matches('[data-ok-missao]')) return;
    const m = metas[target.dataset.okMissao];
    registrar(m, m.meta);
  });
  el.addEventListener('click', ({ target }) => {
    const b = target.closest('[data-missao]');
    if (b) registrar(metas[b.dataset.missao], Number(b.dataset.vezes));
  });
  atualizar();
}
