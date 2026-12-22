import { obter } from './estado.js';
import { buscar, nomeBloco } from './dados.js';

const MAPA_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAPA_ESC[c]);
export const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);

export const NIVEIS = { 1: 'Básico', 2: 'Intermediário', 3: 'Avançado', 4: 'Evolução', 5: 'Especialista' };
const ROTULO_MODALIDADE = { gi: 'Kimono', nogi: 'Sem kimono', ambos: 'Kimono e sem kimono' };
export const modalidadeHtml = (t) => `<span class="selo modalidade" data-m="${esc(t.modalidade)}">${ROTULO_MODALIDADE[t.modalidade] ?? ''}</span>`;
export const nivelHtml =(n) => `<span class="nivel" data-n="${n}">${NIVEIS[n]}</span>`;

// ---------- Ponta da faixa ----------
// A fita vermelha da ponta da faixa com graus brancos: cheio = feito, vazado = falta,
// contorno amarelo = hoje/atual, x = errou. Ponta de ouro = técnica dominada.

/**
 * @param {object} o
 * @param {number} [o.graus]      graus cheios (preenche do primeiro em diante)
 * @param {number} [o.total]      quantos graus a ponta tem
 * @param {boolean|number} [o.hoje] true = o próximo grau é o de hoje; número = índice do grau de hoje
 * @param {number[]} [o.erro]     índices marcados com x
 * @param {string[]} [o.estados]  alternativa a graus/hoje/erro: 'c' (cheio), 'x', 'h' (hoje) ou '' por grau
 * @param {boolean} [o.dominada]  ponta de ouro
 * @param {boolean} [o.vazia]     só o contorno (técnica nunca estudada)
 * @param {number} [o.nova]       índice do grau que acabou de entrar (anima)
 * @param {'p'|'m'|'g'|'quiz'} [o.tamanho]
 * @param {string} [o.rotulo]     texto do aria-label; sem rótulo a ponta é decorativa (aria-hidden)
 * @param {string} [o.classe]     classes extras
 */
export function pontaHtml({ graus = 0, total = 3, hoje = false, erro = [], estados = null, dominada = false, vazia = false, nova = -1, tamanho = 'm', rotulo = '', classe = '' } = {}) {
  const idxHoje = hoje === true ? (graus < total ? graus : -1) : typeof hoje === 'number' ? hoje : -1;
  const lista = estados ?? Array.from({ length: total }, (_, i) => (erro.includes(i) ? 'x' : i < graus ? 'c' : i === idxHoje ? 'h' : ''));
  const cls = ['ponta', `ponta-${tamanho}`, dominada ? 'ouro' : '', vazia ? 'vazia' : '', classe].filter(Boolean).join(' ');
  const aria = rotulo ? `role="img" aria-label="${esc(rotulo)}"` : 'aria-hidden="true"';
  const g = lista.map((e, i) => `<i class="g${e ? ` ${e}` : ''}${i === nova ? ' nova' : ''}"></i>`).join('');
  return `<span class="${cls}" ${aria}>${g}</span>`;
}

/**
 * Graus de uma técnica (0 a 4), só a partir do progresso salvo (a regra não muda):
 * 1 pela primeira aprovação, +1 por revisão concluída (etapa − 1); dominada = 4.
 */
export function grausTecnica(p) {
  if (p.dominada) return 4;
  return (p.aprovacoes >= 1 ? 1 : 0) + (p.revisao ? Math.max(0, p.revisao.etapa - 1) : 0);
}

/** Ponta de uma técnica para listas e trilhas (4 graus). */
export function pontaTecnicaHtml(p, { atual = false, tamanho = 'p' } = {}) {
  const graus = grausTecnica(p);
  const rotulo = p.dominada ? 'dominada, 4 de 4 graus'
    : p.aprovacoes ? `aprovada, ${graus} de 4 graus`
      : p.tentativas ? 'estudada, ainda não aprovada' : 'não estudada';
  return pontaHtml({ graus, total: 4, dominada: !!p.dominada, vazia: !p.tentativas, tamanho, rotulo: atual ? `${rotulo}; próxima da trilha` : rotulo, classe: atual ? 'atual' : '' });
}

/** Ícones de traço usados nas telas (decorativos: o significado fica no texto). */
export const ICONES = {
  check: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  x: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  mais: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  voltar: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  seta: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  pergunta: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/></svg>',
  expandir: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  elos: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 1 0-5.6l2.4-2.4a4 4 0 0 1 5.6 5.6L16.6 13M14 10a4 4 0 0 1 0 5.6l-2.4 2.4a4 4 0 0 1-5.6-5.6L7.4 11"/></svg>',
};

export function toast(texto) {
  const caixa = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = texto;
  caixa.append(el);
  setTimeout(() => el.remove(), 4000);
}

/** Abre a folha (modal) com título e conteúdo HTML; devolve o elemento de conteúdo. */
let aberturaFolha = 0;
export function abrirFolha(titulo, html, aoFechar) {
  const folha = document.getElementById('folha');
  const minha = ++aberturaFolha;
  folha.onclose = null;
  if (folha.open) folha.close();
  folha.innerHTML = `
    <div class="folha-topo"><h2 id="folha-titulo">${esc(titulo)}</h2>
      <button type="button" class="icone-botao" data-fechar aria-label="Fechar">${ICONES.x}</button></div>
    <div class="folha-conteudo">${html}</div>`;
  folha.querySelector('[data-fechar]').onclick = () => folha.close();
  // O evento "close" chega depois; só limpa se esta ainda for a folha atual e estiver fechada.
  folha.onclose = () => { if (minha === aberturaFolha && !folha.open) { folha.onclose = null; folha.innerHTML = ''; aoFechar?.(); } };
  folha.onclick = (e) => { if (e.target === folha) folha.close(); };
  folha.showModal();
  return folha.querySelector('.folha-conteudo');
}
export const fecharFolha = () => document.getElementById('folha').close();

/** Seletor de técnica com busca por nome (a posição é sempre ligada ao id). */
export function escolherTecnica(titulo, aoEscolher, aoCancelar) {
  let escolheu = false;
  const corpo = abrirFolha(titulo, `
    <label class="campo" for="busca-tecnica">Buscar por nome, ID, posição ou vídeo</label>
    <input id="busca-tecnica" type="search" autocomplete="off" placeholder="Ex.: armlock ou link do YouTube…">
    <ul class="lista" id="resultado-busca" aria-live="polite"></ul>`, () => { if (!escolheu) aoCancelar?.(); });
  const input = corpo.querySelector('input');
  const lista = corpo.querySelector('#resultado-busca');
  const desenhar = () => {
    const r = buscar(input.value, 40, obter().videosCustom);
    lista.innerHTML = r.length
      ? r.map((t) => `<li><button type="button" class="item" data-id="${t.id}"><span class="corpo"><span class="nome">${esc(t.nome)}</span><br><span class="meta">${esc(nomeBloco(t.bloco))} · ${esc(t.posicao_partida)}</span></span></button></li>`).join('')
      : '<li class="vazio">Nenhuma técnica encontrada.</li>';
  };
  input.addEventListener('input', desenhar);
  lista.addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    escolheu = true;
    fecharFolha();
    aoEscolher(b.dataset.id);
  });
  desenhar();
  setTimeout(() => input.focus(), 50);
}

export function baixarArquivo(nome, conteudo, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function embaralhar(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Desenhos de posição (piloto do item 18) ----------
// Você na fita vermelha, o parceiro na cor do texto. O SVG entra inline (fetch + DOMParser)
// para seguir var(--fita) e currentColor nos dois temas; data-voce="cima"/"baixo" troca o lado.
// Se o arquivo faltar, a tela segue sem desenho e sem erro. Não usar em listas (abaixo de ~96 px some).

/** id da posição (data/posicoes.json) → [arquivo em img/posicoes/, lado de "você"]. */
export const DESENHOS_POSICAO = {
  'guarda-fechada-por-baixo': ['guarda-fechada', 'baixo'],
  'guarda-fechada-por-cima': ['guarda-fechada', 'cima'],
  '100kg-por-cima': ['cem-kg', 'cima'],
  '100kg-por-baixo': ['cem-kg', 'baixo'],
  'montada-por-cima': ['montada', 'cima'],
  'montada-por-baixo': ['montada', 'baixo'],
};
export const temDesenho = (posId) => !!DESENHOS_POSICAO[posId];

/** Lugar do desenho no HTML; o SVG chega depois com montarDesenhos(el). */
export const desenhoPosicaoHtml = (posId, classe = '') => (temDesenho(posId) ? `<div class="desenho-posicao${classe ? ` ${classe}` : ''}" data-desenho="${esc(posId)}"></div>` : '');

const cacheDesenhos = new Map(); // arquivo → Promise<Element|null>
let contadorDesenho = 0;
function carregarDesenho(arquivo) {
  if (!cacheDesenhos.has(arquivo)) {
    cacheDesenhos.set(arquivo, fetch(`img/posicoes/${arquivo}.svg`)
      .then((r) => (r.ok ? r.text() : null))
      .then((txt) => {
        if (!txt) return null;
        const svg = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
        return svg?.nodeName === 'svg' ? svg : null;
      })
      .catch(() => null));
  }
  return cacheDesenhos.get(arquivo);
}

/** Troca os lugares [data-desenho] de `el` pelos SVGs. Lugar sem arquivo some. */
export function montarDesenhos(el) {
  el.querySelectorAll('[data-desenho]').forEach(async (lugar) => {
    const [arquivo, voce] = DESENHOS_POSICAO[lugar.dataset.desenho] ?? [];
    const modelo = arquivo ? await carregarDesenho(arquivo) : null;
    if (!modelo || !lugar.isConnected) { lugar.remove(); return; }
    const svg = document.importNode(modelo, true);
    // ids únicos: o mesmo desenho pode aparecer duas vezes na tela (partida e chegada).
    const suf = `-${++contadorDesenho}`;
    svg.querySelectorAll('[id]').forEach((n) => { n.id += suf; });
    svg.removeAttribute('aria-labelledby');
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.querySelector('title')?.remove(); // o título do arquivo é o do lado padrão; o aria-label diz o lado certo
    const desc = svg.querySelector('desc');
    if (desc?.id) svg.setAttribute('aria-describedby', desc.id);
    svg.setAttribute('data-voce', voce);
    svg.setAttribute('class', 'posicao');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', svg.getAttribute(`data-titulo-${voce}`) || '');
    lugar.replaceChildren(svg);
  });
}
