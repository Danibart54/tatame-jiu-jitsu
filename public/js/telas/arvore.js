import { guiasDefesa, tecnica, serveNoFoco, NOMES_MODALIDADE } from '../nucleo/dados.js';
import { obter } from '../nucleo/estado.js';
import { esc, escolherTecnica, modalidadeHtml, nivelHtml, ICONES } from '../nucleo/ui.js';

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

// Não tratar uma defesa do parceiro ou a entrada de outra posição como
// alternativa de quem iniciou o golpe. Só a reação explícita autoriza encadear.
export function planoB(t, ramos, progresso = {}) {
  if (t.reacao_parceiro?.trim()) {
    const resposta = ramos.find(r => r.tipo === 'continuacao' && r.alvo.id === t.continuacao &&
      r.reacao === t.reacao_parceiro && serveNoFoco(r.alvo, t.modalidade));
    if (resposta) return { alvo: resposta.alvo, motivo: 'Se o parceiro reagir assim · ' + resposta.reacao };
  }
  const estudada = alvo => Number(!!progresso[alvo.id]?.aprovacoes);
  const opcao = ramos.filter(r => r.tipo === 'variacao' && r.alvo.posicao_partida === t.posicao_partida &&
    r.alvo.objetivo_tipo === t.objetivo_tipo && serveNoFoco(r.alvo, t.modalidade) && r.alvo.nivel <= t.nivel)
    .sort((a,b) => estudada(b.alvo) - estudada(a.alvo) || a.alvo.nivel - b.alvo.nivel)[0];
  return opcao ? { alvo: opcao.alvo, motivo: 'Recomece na mesma posição e compare esta variação.' } : null;
}

export function planoBHtml(t, ramos) {
  const alternativa = planoB(t, ramos, obter().progresso);
  if (!alternativa) return '';
  return `<div class="arv-plano">
    <strong>Plano B</strong>
    <p>${esc(alternativa.motivo)}</p>
    <a href="#/laboratorio/${esc(alternativa.alvo.id)}">Ensaiar · ${esc(alternativa.alvo.nome)} →</a>
    <p class="apoio">Só antes do encaixe final. Pare ao primeiro sinal de desistência ou desconforto.</p>
  </div>`;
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
  const guias = atual ? guiasDefesa(atual.id) : [];
  const grupoGuias = guias.length ? `<section class="arv-grupo" data-ramo="guia">
    <h4>Defesa em três passos</h4><div>${guias.map(g => `<a class="arv-no" href="#/guia/${esc(g.id)}">
      <strong>${esc(g.nome)}</strong><span>${esc(g.posicao_partida)}</span><b aria-hidden="true">→</b></a>`).join('')}</div>
  </section>` : '';
  const grupos = grupoGuias + Object.entries(rotulos).map(([tipo, titulo]) => {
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
    <a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>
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
          ${planoBHtml(atual, ramos)}
        </article>
        <div class="arv-ramos">${grupos || '<p>Sem ramificações verificadas neste foco. Busque outra técnica para explorar.</p>'}</div>
      </div>`}
  </section>`;
  el.querySelector('[data-arv-busca]').onclick = () =>
    escolherTecnica('Novo ponto de partida', codigo => irPara('#/arvore/' + encodeURIComponent(codigo)));
}
