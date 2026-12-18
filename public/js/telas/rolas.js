import { obter } from '../estado.js';
import { tecnica } from '../dados.js';
import { esc, ICONES, toast } from '../ui.js';
import { FAIXAS, POSICOES_FINAL, resumoRolas, sucessosDe } from '../rolas.js';

export function editarRolas(el, dados, golpes) {
  const r = dados.rolas ??= { faixas: [], dificuldades: [], tentativas: [] };
  const nome = id => esc(tecnica(id)?.nome ?? id);
  const render = () => {
    el.innerHTML = `
      <summary>Rolas e tentativas <span class="apoio">· ${r.faixas.length || 'opcional'}</span></summary>
      <p class="apoio">Adicione cada rola do dia. A faixa do parceiro é opcional.</p>
      ${r.faixas.map((faixa, i) => `<div class="linha-rola">
        <label for="parceiro-${i}">Rola ${i + 1}</label>
        <select id="parceiro-${i}" data-faixa-rola="${i}"><option value="">Sem faixa informada</option>
        ${Object.entries(FAIXAS).map(([id, rotulo]) => `<option value="${id}" ${id === faixa ? 'selected' : ''}>${rotulo}</option>`).join('')}</select>
        <button type="button" class="icone-botao" data-tirar-rola="${i}" aria-label="Excluir rola ${i + 1}">${ICONES.x}</button></div>`).join('')}
      <button type="button" class="botao discreto largo mt-2" data-novo-rola>${ICONES.mais}Adicionar rola</button>
      <label class="campo" for="tentativa-golpe">Tentativas de finalização</label>
      <p class="apoio">Inclua os acertos no total. Marque cada acerto com o mesmo golpe em “Finalizações do dia”.</p>
      <select id="tentativa-golpe"><option value="">Adicionar golpe…</option>
      ${golpes.filter(t => !r.tentativas.some(x => x.tecnicaId === t.id)).map(t => `<option value="${esc(t.id)}">${esc(t.nome)} · ${esc(t.posicao_partida ?? t.id)}</option>`).join('')}</select>
      ${r.tentativas.map(({ tecnicaId, total }, i) => `<div class="linha-rola tentativa-rola">
        <label for="tentativa-${i}">${nome(tecnicaId)}</label>
        <input type="number" inputmode="numeric" min="1" step="1" value="${total}" id="tentativa-${i}" data-total-rola="${i}" aria-label="Total de tentativas de ${nome(tecnicaId)}">
        <button type="button" class="icone-botao" data-tirar-golpe="${i}" aria-label="Remover tentativas de ${nome(tecnicaId)}">${ICONES.x}</button></div>`).join('')}
      <fieldset><legend>Onde tive dificuldade</legend><div class="chips">
        ${POSICOES_FINAL.map(p => `<button type="button" class="chip" data-dificuldade="${p}" aria-pressed="${r.dificuldades.includes(p)}">${p}</button>`).join('')}
      </div></fieldset>`;
  };
  render();
  el.addEventListener('input', ({ target }) => {
    if (target.hasAttribute('data-total-rola')) r.tentativas[target.dataset.totalRola].total = target.valueAsNumber;
  });
  el.addEventListener('change', ({ target }) => {
    if (target.hasAttribute('data-faixa-rola')) r.faixas[target.dataset.faixaRola] = target.value;
    if (target.id !== 'tentativa-golpe' || !target.value) return;
    const tecnicaId = target.value;
    r.tentativas.push({ tecnicaId, total: Math.max(1, sucessosDe(dados.placar, tecnicaId)) });
    render();
    const campo = el.querySelector('#tentativa-' + (r.tentativas.length - 1));
    campo.focus();
    campo.select();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const { dificuldade, tirarRola, tirarGolpe } = b.dataset;
    if (dificuldade) {
      const marcado = r.dificuldades.includes(dificuldade);
      if (marcado) r.dificuldades.splice(r.dificuldades.indexOf(dificuldade), 1);
      else r.dificuldades.push(dificuldade);
      b.setAttribute('aria-pressed', String(!marcado));
      return;
    }
    if (tirarRola !== undefined) r.faixas.splice(Number(tirarRola), 1);
    else if (tirarGolpe !== undefined) r.tentativas.splice(Number(tirarGolpe), 1);
    else r.faixas.push('');
    render();
    el.querySelector(tirarGolpe !== undefined ? '#tentativa-golpe' : '[data-novo-rola]').focus();
  });
  return () => {
    const i = r.tentativas.findIndex(x => !Number.isSafeInteger(x.total) || x.total < Math.max(1, sucessosDe(dados.placar, x.tecnicaId)));
    if (i === -1) return true;
    el.open = true;
    el.querySelector('#tentativa-' + i).focus();
    toast('Informe pelo menos uma tentativa e inclua todas as finalizações que você fez com esse golpe.');
    return false;
  };
}

export function montarRolas(el) {
  const r = resumoRolas(obter().treinos);
  const contagens = (titulo, itens) => itens.length ? `<p class="apoio"><strong>${titulo}</strong><br>${itens.map(([p, n]) => `${esc(p)} · ${n}`).join(' &nbsp; ')}</p>` : '';
  el.innerHTML = `<details class="cartao estatistica-rola">
    <summary>Desempenho nos rolas <span class="apoio">${r.quantidade ? '· ' + r.quantidade + (r.quantidade === 1 ? ' registrado' : ' registrados') : ''}</span></summary>
    ${r.comPlacar ? `<table><caption>Placar acumulado em ${r.comPlacar} ${r.comPlacar === 1 ? 'treino' : 'treinos'}</caption>
    <thead><tr><th scope="col">Resultado</th><th scope="col">Fiz</th><th scope="col">Sofri</th></tr></thead>
    <tbody>${[['raspagem','Raspagens'],['passagem','Passagens'],['finalizacao','Finalizações']].map(([k, nome]) =>
      `<tr><th scope="row">${nome}</th><td>${r.placar.eu[k] ?? 0}</td><td>${r.placar.sofri[k] ?? 0}</td></tr>`).join('')}</tbody></table>` : ''}
    ${contagens('Rolas por faixa do parceiro', r.faixas.map(([f,n]) => [FAIXAS[f] ?? 'Sem informação', n]))}
    ${contagens('Treinos com dificuldade por posição', r.dificuldades)}
    ${r.eficiencia.length ? `<h4>Acertos por tentativa</h4>
    ${r.eficiencia.map(x => `<div class="taxa-rola"><span>${esc(tecnica(x.tecnicaId)?.nome ?? x.tecnicaId)}</span>
      <strong>${x.sucessos}/${x.tentativas} · ${x.percentual}%</strong><progress value="${x.sucessos}" max="${x.tentativas}" aria-label="Taxa de sucesso em ${esc(tecnica(x.tecnicaId)?.nome ?? x.tecnicaId)}"></progress></div>`).join('')}
    <p class="apoio">Cada taxa considera apenas os treinos com tentativas registradas para aquele golpe.</p>` :
    '<p class="apoio">Em Registrar treino, abra Rolas e tentativas para acompanhar sua eficiência por golpe.</p>'}
  </details>`;
}
