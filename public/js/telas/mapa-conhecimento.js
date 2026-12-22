import { posicaoDoTexto } from '../nucleo/dados.js';
import { mapaConhecimento } from '../nucleo/estado.js';
import { esc } from '../nucleo/ui.js';

const FAIXAS = { reforcar: 'Reforçar', curso: 'Em evolução', forte: 'Ponto forte', novo: 'Sem quiz' };
const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

function linha(x) {
  const fatos = [];
  if (x.perguntas) {
    fatos.push(`${x.acertos}/${x.perguntas} acertos`, `${x.revisoes}/3 revisões`);
    if (x.dias !== null) fatos.push(x.dias === 0 ? 'estudada hoje' : `há ${x.dias} dia${x.dias === 1 ? '' : 's'}`);
  }
  if (x.treinos) fatos.push(`${x.pontos.toLocaleString('pt-BR')}/${x.treinos} no treino`);
  if (x.revisar) fatos.push('revisão pendente');
  return `<li data-faixa="${x.faixa}">
    <a href="#/tecnica/${esc(x.tecnica.id)}">
      <strong>${esc(x.tecnica.nome)}</strong>
      <span class="saber-nota">${x.nota === null ? 'Sem quiz' : x.nota + '%'}</span>
      ${x.nota === null ? '' : `<span class="barra" aria-hidden="true"><span style="width:${x.nota}%"></span></span>`}
      ${fatos.length ? `<span class="apoio">${x.nota === null ? '' : FAIXAS[x.faixa] + ' · '}${esc(fatos.join(' · '))}</span>` : ''}
    </a>
  </li>`;
}

export function montarMapaConhecimento(el) {
  const itens = mapaConhecimento().map((x) => {
    const t = x.tecnica;
    const grupo = posicaoDoTexto(t.posicao_partida)?.nome || t.posicao_partida || 'Outras técnicas';
    return { ...x, grupo, busca: normalizar(`${grupo} ${t.nome} ${t.id}`) };
  }).sort((a, b) => (a.nota ?? 101) - (b.nota ?? 101) || a.tecnica.nome.localeCompare(b.tecnica.nome, 'pt-BR'));
  const avaliadas = itens.filter((x) => x.nota !== null).length;
  el.innerHTML = `
    <h3 id="t-mapa-saber">Mapa de conhecimento</h3>
    <p class="apoio">${avaliadas} de ${itens.length} técnicas com estimativa. Abra uma posição para ver o que reforçar primeiro.</p>
    <details>
      <summary>Explorar por posição</summary>
      <label class="campo" for="saber-busca">Posição ou técnica</label>
      <input type="search" id="saber-busca" placeholder="Guarda fechada, triângulo…" autocomplete="off">
      <label class="campo" for="saber-filtro">Mostrar</label>
      <select id="saber-filtro">
        <option value="">Todas as técnicas</option>
        <option value="revisar">Revisões pendentes</option>
        ${Object.entries(FAIXAS).map(([id, nome]) => `<option value="${id}">${nome} (${itens.filter((x) => x.faixa === id).length})</option>`).join('')}
      </select>
      <details class="mt-2">
        <summary>Como a estimativa funciona?</summary>
        <p class="apoio">O quiz vale 50 pontos pela proporção de acertos. As três revisões valem 25. O último estudo vale 10 por uma semana e perde um ponto a cada três dias até zerar.</p>
        <p class="apoio">A prática vale 15 pela média dos treinos. Cada técnica conta uma vez por treino. Vale 1 se saiu, meio se quase saiu e 0 se falhou. O plano tem prioridade sobre as falhas marcadas e o placar. Sofrer um golpe não diminui a nota de ataque.</p>
        <p class="apoio">Sem prática registrada, os 85 pontos de estudo equivalem a 100%. Sem quiz, a técnica fica sem nota. Abaixo de 60% vale reforçar, de 60% a 84% está em evolução e a partir de 85% é ponto forte. A regra do exame continua a mesma.</p>
      </details>
      <p class="apoio" role="status"></p>
      <div data-grupos></div>
    </details>`;

  const busca = el.querySelector('#saber-busca');
  const filtro = el.querySelector('#saber-filtro');
  function mostrar() {
    const termos = normalizar(busca.value.trim()).split(/\s+/);
    const selecao = itens.filter((x) => (filtro.value === 'revisar' ? x.revisar : !filtro.value || x.faixa === filtro.value)
      && termos.every((s) => x.busca.includes(s)));
    const grupos = new Map();
    for (const x of selecao) {
      if (!grupos.has(x.grupo)) grupos.set(x.grupo, []);
      grupos.get(x.grupo).push(x);
    }
    el.querySelector('[role=status]').textContent = selecao.length
      ? `${selecao.length} técnica${selecao.length === 1 ? '' : 's'} em ${grupos.size} ${grupos.size === 1 ? 'posição' : 'posições'}`
      : 'Nenhuma técnica encontrada. Tente outro filtro ou busca.';
    el.querySelector('[data-grupos]').innerHTML = [...grupos].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([nome, lista]) => `<details${grupos.size <= 3 ? ' open' : ''}>
        <summary>${esc(nome)} <span class="apoio">(${lista.length})</span></summary>
        <ul>${lista.map(linha).join('')}</ul>
      </details>`).join('');
  }
  busca.addEventListener('input', mostrar);
  filtro.addEventListener('change', mostrar);
  mostrar();
}
