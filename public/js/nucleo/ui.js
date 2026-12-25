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
  chama: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 1.5-2 0-5 2-9.500z"/></svg>',
  caderno: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18H6zM9.5 3v18M13 8h2.500M13 12h2.5"/></svg>',
  cartas: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l9-4 6 14-9 4zM17 6h4v12h-3"/></svg>',
  prancheta: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5H5v16h14V5h-1M9 3h6v4H9zM8.5 14l2.5 2.5 4.5-5"/></svg>',
  conversa: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12.500h5"/></svg>',
  camera: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h12v10H3zM15 11.500l6-3.500v8l-6-3.5"/></svg>',
  agenda: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 15l2.5 2.500L16 13"/></svg>',
  corpo: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a2 2 0 1 0 .01 0M4 11l8-1.5 8 1.500M12 9.500V15M12 15l-5 6M12 15l5 6"/></svg>',
  mapa: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/></svg>',
  arvore: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10a2 2 0 1 0 .01 0M19 3a2 2 0 1 0 .01 0M19 17a2 2 0 1 0 .01 0M7 12h5M17 5h-5v14h5"/></svg>',
  alvo: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 .01 0M12 7.500a4.5 4.5 0 1 0 .01 0M12 12v.01"/></svg>',
  trofeu: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4q0 4 3.5 4.500M17 6h3q0 4-3.5 4.500M12 14v4M8 21h8M10 18h4"/></svg>',
  domino: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8h20v8H2zM12 8v8M7 12v.01M15 14v.01M19 10v.01"/></svg>',
  roleta: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 .01 0M12 3v18M4.2 7.500l15.6 9M4.2 16.500l15.6-9"/></svg>',
  olho: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12q10-14 20 0-10 14-20 0zM12 9a3 3 0 1 0 .01 0"/></svg>',
  relogio: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5a8 8 0 1 0 .01 0M12 9v4l3 2M9 2h6"/></svg>',
  balanca: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v17M7 21h10M4 7h16M6 7l-3 7h6zM18 7l-3 7h6z"/></svg>',
  ferramenta: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4a5 5 0 0 0-5 7l-7 7 3 3 7-7a5 5 0 0 0 7-5l-3 2-3-1-1-3z"/></svg>',
  ideia: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.500q1 1 1 2.500h6q0-1.5 1-2.500A6 6 0 0 0 12 3z"/></svg>',
  coracao: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/></svg>',
  coroa: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19h16M5 15L3 6l5 4 4-6 4 6 5-4-2 9z"/></svg>',
  raio: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L5 14h6l-1 8 8-12h-6z"/></svg>',
  dado: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM8.5 8.500v.01M15.5 8.500v.01M12 12v.01M8.5 15.500v.01M15.5 15.500v.01"/></svg>',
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

/** Cartão de entrada: o cartão inteiro é o link. `selo` já vem em HTML. */
export const entradaHtml = (href, icone, titulo, desc, selo = '') => `<a class="entrada" href="${href}"><span class="marca-ic">${ICONES[icone]}</span><span><strong>${esc(titulo)}</strong><span class="desc">${esc(desc)}</span>${selo}</span>${ICONES.seta}</a>`;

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
