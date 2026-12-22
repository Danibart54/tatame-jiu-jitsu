import { obter } from '../nucleo/estado.js';
import { tecnica } from '../nucleo/dados.js';
import { esc } from '../nucleo/ui.js';
import { hoje, somarDias } from '../nucleo/datas.js';
import { FAIXAS, EVENTOS_ROLA } from '../regras/rolas.js';
import { historicoRolas, lerPadroes, padroesPositivos } from '../regras/padroes.js';

const foco = {
  perda: 'Combine com o professor um exercício de manutenção da posição que você perdeu.',
  passagem_sofrida: 'Comece o próximo exercício na guarda. Treine a reposição antes de o parceiro consolidar a passagem.',
  controle_sofrido: 'Reveja com o professor a entrada no controle e treine uma saída com resistência leve.',
  isolamento: 'Treine com o professor como reconhecer o início do isolamento e interromper o ataque cedo.',
};

function ataque({ id, total, padrao }) {
  const golpe = tecnica(id);
  const link = golpe?.ligacoes?.find(l => l.tipo === 'defesa' && l.id !== id && tecnica(l.id));
  const defesa = link && tecnica(link.id);
  return `<div class="padrao-golpe">
    <strong>${esc(golpe?.nome ?? (id || 'Golpe sem identificação'))} · ${total}×</strong>
    ${padrao ? `<p>Em ${padrao.n} de ${total} registros, esta sequência apareceu antes da finalização.</p>
      <ol>${padrao.serie.map(tipo => `<li>${esc(EVENTOS_ROLA[tipo])}</li>`).join('')}</ol>
      <p>${foco[padrao.serie[0]]}</p>` : ''}
    ${defesa ? `<a href="#/tecnica/${esc(defesa.id)}">Estudar defesa · ${esc(defesa.nome)}</a>` : ''}
  </div>`;
}

function registro(r) {
  const lances = r.eventos.map(e => [EVENTOS_ROLA[e.tipo], tecnica(e.tecnicaId)?.nome, e.posicao]
    .filter(Boolean).map(esc).join(' · '));
  return `<li>
    <strong>${esc(r.data.split('-').reverse().join('/'))} · Rola ${r.numero}</strong>
    <div>${esc(r.apelido || 'Sem apelido')}${r.faixa ? ' · Faixa ' + esc(FAIXAS[r.faixa]) : ''}</div>
    <div class="apoio">${lances.join(' → ') || 'Sem eventos registrados'}</div>
  </li>`;
}

function painel(rolas) {
  if (!rolas.length) return '<p>Nenhum rola neste período. Tente ampliar o intervalo.</p>';
  const r = lerPadroes(rolas);
  const principal = r.dificuldades[0];
  return `<div class="padrao-placar">
    <span><b>${rolas.length}</b>Rolas</span>
    <span><b>${r.feitas}</b>Finalizei</span>
    <span><b>${r.sofridas}</b>Sofri</span>
  </div>
  <p class="apoio">${r.comEventos} de ${rolas.length} com eventos. Só entram os detalhes dos rolas, sem somar o placar diário.</p>
  ${principal ? `<h4>Dificuldades registradas</h4>
    <p>${r.dificuldades.map(([tipo, n]) => esc(EVENTOS_ROLA[tipo]) + ' · ' + n + '×').join(' &nbsp; ')}</p>
    ${r.ataques.some(a => a.padrao?.serie[0] === principal[0]) ? '' : `<p>${foco[principal[0]]}</p>`}` : ''}
  <h4>Sequências que deram certo</h4>
  ${padroesPositivos(rolas).slice(0, 3).map(({serie, n}) => `<p><strong>${n} rolas</strong> · ${serie.map(([tipo, id]) => [EVENTOS_ROLA[tipo], tecnica(id)?.nome].filter(Boolean).map(esc).join(' · ')).join(' → ')}</p>`).join('') ||
    '<p class="apoio">Registre a mesma sequência de ações antes de finalizar em dois rolas diferentes para ver um padrão aqui.</p>'}
  <h4>Antes das finalizações sofridas</h4>
  ${r.ataques.map(ataque).join('') || '<p>Nenhuma finalização sofrida nos detalhes dos rolas deste filtro.</p>'}
  <p class="apoio">Procuramos repetições em até quatro lances de dificuldade consecutivos antes de cada finalização sofrida. Duas ocorrências já geram uma pista para investigar com o professor. A ordem dos registros não comprova a causa.</p>
  <details><summary>Histórico do mais recente ao mais antigo</summary>
    <ul data-lista-rolas></ul>
    <button type="button" class="botao discreto largo" data-mais-rolas>Mostrar mais rolas</button>
  </details>`;
}

export function montarPadroes(el) {
  const data = hoje();
  const todos = historicoRolas(obter().treinos, data);
  const parceiros = new Map();
  for (const r of todos) if (r.chave && !parceiros.has(r.chave)) parceiros.set(r.chave, r.apelido);
  const nomes = [...parceiros].sort((a,b) => a[1].localeCompare(b[1], 'pt-BR'));
  el.innerHTML = `<details class="cartao padroes-rola">
    <summary>Parceiros e padrões do jogo</summary>
    <p class="apoio">No registro de treino, adicione os eventos de cada rola na ordem em que aconteceram. Use um apelido diferente para cada parceiro e evite nomes reais.</p>
    ${todos.length ? `<div class="padrao-filtros">
      <label>Parceiro<select data-parceiro>
        <option value="">Todos os rolas</option>
        ${nomes.map(([, nome], i) => `<option value="${i}">${esc(nome)}</option>`).join('')}
      </select></label>
      <label>Período<select data-periodo-rola>
        <option value="">Todo o histórico</option>
        <option value="30">Últimos 30 dias</option>
        <option value="90">Últimos 90 dias</option>
      </select></label>
    </div><div data-padrao-resumo aria-live="polite"></div>` : ''}
  </details>`;
  if (!todos.length) return;
  const parceiro = el.querySelector('[data-parceiro]');
  const periodo = el.querySelector('[data-periodo-rola]');
  const resumo = el.querySelector('[data-padrao-resumo]');
  function atualizar() {
    const inicio = periodo.value ? somarDias(data, 1 - Number(periodo.value)) : '';
    const chave = nomes[parceiro.value]?.[0];
    const rolas = todos.filter(r => r.data >= inicio && (!chave || r.chave === chave));
    resumo.innerHTML = painel(rolas);
    if (!rolas.length) return;
    const lista = resumo.querySelector('[data-lista-rolas]');
    const mais = resumo.querySelector('[data-mais-rolas]');
    let i = 0;
    function ampliar() {
      lista.insertAdjacentHTML('beforeend', rolas.slice(i, i + 10).map(registro).join(''));
      i += 10;
      mais.hidden = i >= rolas.length;
    }
    mais.onclick = ampliar;
    ampliar();
  }
  parceiro.onchange = periodo.onchange = atualizar;
  atualizar();
}
