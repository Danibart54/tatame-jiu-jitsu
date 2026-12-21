import { tecnica, serveNoFoco, NOMES_MODALIDADE } from '../dados.js';
import { obter } from '../estado.js';
import { esc, escolherTecnica, modalidadeHtml, nivelHtml } from '../ui.js';

const rotulos = {
  continuacao: 'Continuar a sequência',
  defesa: 'Trocar de lado e defender',
  ataque: 'Ver o ataque que origina a defesa',
  variacao: 'Comparar variações',
  familia: 'Voltar à técnica principal',
  vem_antes: 'Explorar entradas',
};
const inversos = { ataque: 'defesa', familia: 'variacao', vem_antes: 'continuacao' };

// Cada ligação inversa precisa da autorização no sentido da ficha original.
// "Vizinho" e a semelhança dos nomes não estabelecem uma transição.
export function ramosArvore(t, foco = 'todas', resolver = tecnica) {
  const itens = [];
  const vistos = new Set([t.id]);
  for (const tipo of Object.keys(rotulos)) {
    for (const l of t.ligacoes ?? []) {
      if (l.tipo !== tipo || vistos.has(l.id)) continue;
      const alvo = resolver(l.id);
      if (!alvo || !serveNoFoco(alvo, foco)) continue;
      if (inversos[tipo]) {
        if (!alvo.sugestoesJogo?.includes(t.id) ||
            !alvo.ligacoes?.some(x => x.id === t.id && x.tipo === inversos[tipo])) continue;
      } else if (!t.sugestoesJogo?.includes(l.id)) continue;
      vistos.add(l.id);
      const reacao = tipo === 'continuacao' && alvo.id === t.continuacao ? t.reacao_parceiro : '';
      itens.push({ tipo, alvo, reacao });
    }
  }
  return itens;
}

// A URL guarda uma trilha de exploração, não uma sequência de golpes.
// Rejeita saltos inseridos no link e preserva o trecho válido do caminho.
export function caminhoArvore(param, foco, resolver = tecnica) {
  const caminho = [];
  for (const id of param.split('~')) {
    const atual = caminho.at(-1);
    const t = resolver(id);
    if (!t || caminho.some(x => x.id === t.id)) break;
    if (atual && !ramosArvore(atual, foco, resolver).some(r => r.alvo.id === t.id)) break;
    caminho.push(t);
  }
  return caminho;
}

const rota = caminho => '#/arvore/' + caminho.map(t => encodeURIComponent(t.id)).join('~');

function ramoHtml(r, caminho) {
  const { alvo, reacao } = r;
  const anterior = caminho.findIndex(t => t.id === alvo.id);
  const link = rota(anterior < 0 ? [...caminho, alvo] : caminho.slice(0, anterior + 1));
  return `<a class="arv-no" href="${link}">
    ${reacao ? `<span class="arv-reacao">Reação do parceiro · ${esc(reacao)}</span>` : ''}
    <strong>${esc(alvo.nome)}</strong>
    <span>${esc(alvo.posicao_partida)} · ${esc(NOMES_MODALIDADE[alvo.modalidade])}</span>
    ${anterior < 0 ? '' : '<span>Retomar neste ponto</span>'}
    <b aria-hidden="true">${anterior < 0 ? '→' : '↩'}</b>
  </a>`;
}

export function renderArvore(el, irPara, id = 'G02') {
  const foco = obter().config?.foco ?? 'todas';
  const caminho = caminhoArvore(id, foco);
  const atual = caminho.at(-1);
  const ramos = atual ? ramosArvore(atual, foco) : [];
  const grupos = Object.entries(rotulos).map(([tipo, titulo]) => {
    const opcoes = ramos.filter(r => r.tipo === tipo);
    return opcoes.length ? `<section class="arv-grupo" data-ramo="${tipo}">
      <h4>${titulo}</h4><div>${opcoes.map(r => ramoHtml(r, caminho)).join('')}</div>
    </section>` : '';
  }).join('');
  const etapas = caminho.map((t, i) => i === caminho.length - 1
    ? `<span aria-current="page">${esc(t.nome)}</span>`
    : `<a href="${rota(caminho.slice(0,i+1))}">${esc(t.nome)}</a><span aria-hidden="true">›</span>`
  ).join('');
  el.innerHTML = `<section class="arv">
    <a class="voltar" href="#/estudar">← Estudar</a>
    <div class="arv-topo">
      <h2 class="titulo-tela">Árvore de decisões</h2>
      <button type="button" class="botao secundario" data-arv-busca>Buscar técnica</button>
    </div>
    ${!atual ? '<p role="status">Técnica não encontrada. Escolha um novo ponto de partida.</p>' : `
      ${caminho.length !== id.split('~').length ? '<p role="status">O caminho mudou ou saiu do seu foco. Exibindo a última etapa disponível.</p>' : ''}
      ${caminho.length > 1 ? `<nav class="arv-caminho" aria-label="Caminho explorado">
        <a class="botao discreto" href="${rota(caminho.slice(0,-1))}">← Voltar um passo</a>
        ${etapas}
      </nav>` : ''}
      <div class="arv-grade">
        <article class="arv-raiz">
          <div class="linha">${nivelHtml(atual.nivel)}${modalidadeHtml(atual)}</div>
          <h3>${esc(atual.nome)}</h3>
          <p class="apoio">${esc(atual.posicao_partida)} → ${esc(atual.posicao_chegada)}</p>
          <p>${esc(atual.objetivo)}</p>
          <div class="arv-dica"><strong>Atenção ao detalhe</strong><br>${esc(atual.pontos_atencao[0])}</div>
          ${atual.seguranca ? `<p class="apoio">${esc(atual.seguranca)}</p>` : ''}
          <div class="linha">
            <a class="botao" href="#/laboratorio/${encodeURIComponent(atual.id)}">Praticar no laboratório</a>
            <a class="botao texto" href="#/tecnica/${encodeURIComponent(atual.id)}">Estudar técnica →</a>
          </div>
        </article>
        <div class="arv-ramos">${grupos || '<p>Sem ramificações verificadas neste foco. Busque outra técnica para explorar.</p>'}</div>
      </div>`}
  </section>`;
  el.querySelector('[data-arv-busca]').onclick = () =>
    escolherTecnica('Novo ponto de partida', codigo => irPara('#/arvore/' + encodeURIComponent(codigo)));
}
