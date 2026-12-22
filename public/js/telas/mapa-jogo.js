import { tecnica } from '../nucleo/dados.js';
import { hoje } from '../nucleo/datas.js';
import { mapaConhecimento, obter } from '../nucleo/estado.js';
import { grafoJogo, partidas } from '../regras/mapa-jogo.js';
import { esc } from '../nucleo/ui.js';

const niveis = { forte: 'Ponto forte', curso: 'Em evolução', reforcar: 'Reforçar', novo: 'Sem quiz' };
const ramos = { continuacao: 'Continuações', defesa: 'Defesas contra a técnica' };

function placar(no) {
  return [no.eu && 'Apliquei ' + no.eu + '×', no.sofri && 'Sofri ' + no.sofri + '×'].filter(Boolean).join(' · ');
}

function cartao(no, raiz) {
  const t = no.tecnica;
  return `<span class="jogo-no" data-faixa="${no.faixa}">
    <strong>${esc(t.nome)}</strong>
    <span class="apoio">${niveis[no.faixa]}${no.nota === null ? '' : ' · ' + no.nota + '%'}${no.revisar ? ' · Revisar' : ''}</span>
    ${placar(no) ? `<span class="apoio">${placar(no)}</span>` : ''}
    ${raiz ? `<a href="#/tecnica/${esc(t.id)}">Estudar técnica</a>` : '<span class="jogo-seta" aria-hidden="true">→</span>'}
  </span>`;
}

export function montarMapaJogo(el) {
  const data = hoje();
  const nos = grafoJogo(mapaConhecimento(data), obter().treinos, data, tecnica);
  el.innerHTML = `<h3 id="t-mapa-jogo">Mapa do meu jogo</h3>
    <p class="apoio">Explore sequências da base a partir do seu placar. As porcentagens estimam o domínio pelo mapa de conhecimento.</p>
    <label>Filtrar início<select data-lado>
      <option value="todos">Todas as técnicas</option>
      <option value="eu">Apliquei no treino</option>
      <option value="sofri">Sofri no treino</option>
    </select></label>
    <label>Começar por<select data-inicio></select></label>
    <div data-arvore></div>`;
  const lado = el.querySelector('[data-lado]');
  const inicio = el.querySelector('[data-inicio]');
  const arvore = el.querySelector('[data-arvore]');
  let caminho = [];

  function mostrar(focar = false) {
    const no = nos.get(caminho.at(-1)?.id);
    if (!no) {
      arvore.innerHTML = '<p role="status">Registre a técnica no placar do Treino do dia para explorar este filtro.</p>';
      return;
    }
    const ordem = lado.value === 'sofri' ? ['defesa', 'continuacao'] : ['continuacao', 'defesa'];
    const trilha = caminho.slice(0, -1).map(({ id }, i) => {
      const tipo = caminho[i + 1].tipo;
      return `<button type="button" data-voltar="${i}">${esc(nos.get(id).tecnica.nome)}</button>
        <span class="apoio">→ ${tipo === 'defesa' ? 'Defesa' : 'Continuação'}</span>`;
    }).join('');
    arvore.innerHTML = `${trilha ? `<div class="jogo-trilha">${trilha}</div>` : ''}
      <div tabindex="-1" class="jogo-raiz">
        <span class="apoio">${esc(no.tecnica.posicao_partida || 'Técnica')}</span>
        ${cartao(no, true)}
      </div>
      <div class="jogo-ramos">${ordem.map((tipo) => `
        <div><h4>${ramos[tipo]}</h4>
          ${no[tipo].map((id) => `<button type="button" data-ir="${esc(id)}" data-tipo="${tipo}">${cartao(nos.get(id), false)}</button>`).join('') || '<p class="apoio">Nenhuma ligação cadastrada.</p>'}
        </div>`).join('')}
      </div>`;
    if (focar) arvore.querySelector('.jogo-raiz').focus();
  }
  function iniciar() {
    caminho = inicio.value ? [{ id: inicio.value }] : [];
    mostrar();
  }
  function filtrar() {
    const lista = partidas(nos, lado.value);
    inicio.disabled = !lista.length;
    inicio.innerHTML = lista.map((no) =>
      `<option value="${esc(no.tecnica.id)}">${esc(no.tecnica.nome)} · ${esc(no.tecnica.id)}${placar(no) ? ' · ' + placar(no) : ''}</option>`
    ).join('') || '<option value="">Sem registros</option>';
    iniciar();
  }
  lado.onchange = filtrar;
  inicio.onchange = iniciar;
  arvore.onclick = (evento) => {
    const botao = evento.target.closest('button');
    if (!botao) return;
    const { ir, tipo, voltar } = botao.dataset;
    const indice = voltar !== undefined ? Number(voltar) : caminho.findIndex((x) => x.id === ir);
    if (indice >= 0) caminho.length = indice + 1;
    else caminho.push({ id: ir, tipo });
    mostrar(true);
  };
  filtrar();
}
