import { interpretar } from './linguagem.js';
// Base de técnicas (somente leitura), carregada dos arquivos JSON em /data.

/** @type {Record<string, any>} */
export const base = {
  versao: '',
  blocos: [],
  fases: [],
  principios: [],
  tecnicas: [],
  guias: [],
  sinonimosPosicoes: [], // nomes estrangeiros das posições (data/glossario.json)
  porId: new Map(),
  trilhas: { sequencia: [], principio: [], bloco: [] },
  trilhaPorId: new Map(),
  redirecionados: {}, // id antigo → id atual (técnicas unidas ou renomeadas)
  lutas: [], // lutas aprovadas (data/lutas.json); vazio se o arquivo faltar
  lutaPorId: new Map(),
  novidades: [], // "Mudou no tatame" (data/novidades.json); vazio se o arquivo faltar
  posicoes: [], // catálogo de posições (data/posicoes.json); vazio se o arquivo faltar
  posicaoPorId: new Map(),
  posicaoPorTexto: new Map(), // texto de posicao_partida/chegada → id da posição
};

/** `raiz`: de onde ler, para quem abre a base de outra pasta do site (a Jornada). */
export async function carregarBase(raiz = '') {
  // lutas.json e novidades.json são opcionais: sem eles o app segue sem lutas e sem novidades.
  const opcional = (url) => fetch(raiz + url).then((r) => (r.ok ? r.json() : [])).then((x) => (Array.isArray(x) ? x : [])).catch(() => []);
  const objeto = (url) => fetch(raiz + url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [t, tr, lutas, novidades, posicoes] = await Promise.all([
    objeto('data/biblioteca.json').then(t => t?.tecnicas ? t : fetch(raiz + 'data/tecnicas.json').then(r => r.json())),
    fetch(raiz + 'data/trilhas.json').then((r) => r.json()),
    opcional('data/lutas.json'),
    opcional('data/novidades.json'),
    objeto('data/posicoes.json'),
  ]);
  Object.assign(base, t);
  base.porId = new Map(t.tecnicas.map((x) => [x.id, x]));
  base.trilhas = tr;
  base.trilhaPorId = new Map([...tr.sequencia, ...tr.principio, ...tr.bloco].map((x) => [x.id, x]));
  definirLutas(lutas);
  base.novidades = novidades;
  definirPosicoes(posicoes);
}

// Requisições simultâneas compartilham o mesmo pacote. Só anexar perguntas
// depois de conferir todas as fichas e a versão, inclusive após atualização da PWA.
const pendentes = new Map();
export async function carregarPerguntas(fichas) {
  const versao = base.versao;
  const pacotes = new Set(fichas.filter(t => t && !t.perguntas).map(t => t.pacote));
  await Promise.all([...pacotes].map(pacote => {
    const chave = versao + ':' + pacote;
    if (!pendentes.has(chave)) {
      const requisicao = fetch('data/quiz-' + pacote + '.json').then(async r => {
        if (!r.ok) throw Error('Pacote indisponível');
        const banco = await r.json();
        const itens = base.tecnicas.filter(t => t.pacote === pacote);
        if (versao !== base.versao || banco.versao !== versao ||
            itens.some(t => !Array.isArray(banco.perguntas?.[t.id]) || banco.perguntas[t.id].length < 5))
          throw Error('Pacote incompatível');
        for (const t of itens) t.perguntas = banco.perguntas[t.id];
      }).finally(() => pendentes.delete(chave));
      pendentes.set(chave, requisicao);
    }
    return pendentes.get(chave);
  }));
}

export async function prepararQuiz(t, revisaoFinal) {
  await carregarPerguntas([t]);
  if (revisaoFinal) {
    const ids = [...t.perguntas.map(p => p.tecnica_relacionada), t.continuacao, ...t.conexoes];
    await carregarPerguntas(ids.filter(Boolean).map(tecnica));
  }
}

// ---------- Posições (item 17: "Estou em…" / mapa) ----------

/** Faixas do mapa, na ordem da luta. As especiais (exercício individual, finalização) ficam fora. */
export const FAIXAS_MAPA = [
  { id: 'em-pe', nome: 'Em pé' },
  { id: 'guarda', nome: 'Guarda' },
  { id: 'passagem', nome: 'Passagem' },
  { id: 'controle', nome: 'Controle' },
  { id: 'costas', nome: 'Costas' },
];

/** Grupos do "o que fazer daqui", na ordem da tela, com os objetivo_tipo de cada um. */
export const GRUPOS_POSICAO = [
  { id: 'atacar', nome: 'Atacar', tipos: ['finalizar'] },
  { id: 'sair', nome: 'Sair', tipos: ['sair', 'proteger'] },
  { id: 'passar', nome: 'Passar', tipos: ['passar'] },
  { id: 'raspar', nome: 'Raspar', tipos: ['inverter'] },
  { id: 'controlar', nome: 'Controlar', tipos: ['controlar'] },
  { id: 'derrubar', nome: 'Derrubar', tipos: ['derrubar'] },
];

/** Guarda o catálogo de posições (também usado pelos testes). Sem catálogo, tudo fica vazio. */
export function definirPosicoes(cat) {
  const lista = Array.isArray(cat?.posicoes) ? cat.posicoes.filter((p) => p && p.id) : [];
  base.posicoes = lista;
  base.posicaoPorId = new Map(lista.map((p) => [p.id, p]));
  const textos = cat && typeof cat.textos === 'object' ? cat.textos : {};
  base.posicaoPorTexto = new Map(Object.entries(textos).filter(([, id]) => base.posicaoPorId.has(id)).map(([txt, id]) => [normalizarPos(txt), id]));
}

const normalizarPos = (s) => String(s ?? '').trim().replace(/\s+/g, ' ').replace(/[‐-―−]/g, '–').toLowerCase();

export const posicao = (id) => base.posicaoPorId.get(id);
/** Posição do catálogo para um texto de posicao_partida/chegada (null se não houver). */
export const posicaoDoTexto = (texto) => base.posicaoPorId.get(base.posicaoPorTexto.get(normalizarPos(texto))) ?? null;

/** Faixas do mapa com as posições de cada uma (sem as especiais). */
export function posicoesPorFaixa() {
  return FAIXAS_MAPA.map((f) => ({ ...f, posicoes: base.posicoes.filter((p) => !p.especial && p.faixa_mapa === f.id) }));
}

/** Técnicas que partem da posição. */
export const tecnicasPartindo = (id) => base.tecnicas.filter((t) => posicaoDoTexto(t.posicao_partida)?.id === id);

/** O que fazer a partir da posição: { atacar, sair, passar, raspar, controlar, derrubar } (listas de técnicas). */
export function tecnicasDaPosicao(id) {
  const grupos = Object.fromEntries(GRUPOS_POSICAO.map((g) => [g.id, []]));
  for (const t of tecnicasPartindo(id)) {
    const g = GRUPOS_POSICAO.find((x) => x.tipos.includes(t.objetivo_tipo));
    if (g) grupos[g.id].push(t);
  }
  return grupos;
}

/**
 * "Se ele te atacar daqui": as técnicas do outro lado (`par`) que finalizam ou atacam
 * (finalizar, ou com ligação de defesa) e as defesas ligadas a cada uma.
 * Devolve [{ ataque, defesas }]; defesas vazias = lacuna da base. Posições simétricas (par = ela mesma) também valem.
 */
export function defesasContra(id) {
  const par = base.posicaoPorId.get(id)?.par;
  if (!par) return [];
  return tecnicasPartindo(par)
    .filter((t) => t.objetivo_tipo === 'finalizar' || (t.ligacoes ?? []).some((l) => l.tipo === 'defesa'))
    .map((ataque) => {
      const defesas = (ataque.ligacoes ?? []).filter((l) => l.tipo === 'defesa').map((l) => tecnica(l.id)).filter(Boolean);
      // Primeiro as defesas que partem desta posição; depois as outras ligadas.
      defesas.sort((a, b) => (posicaoDoTexto(b.posicao_partida)?.id === id) - (posicaoDoTexto(a.posicao_partida)?.id === id));
      return { ataque, defesas: [...new Map(defesas.map((d) => [d.id, d])).values()] };
    });
}

/** Guarda as lutas aprovadas (também usado pelos testes). */
export function definirLutas(lutas = []) {
  base.lutas = Array.isArray(lutas) ? lutas : [];
  base.lutaPorId = new Map(base.lutas.map((l) => [l.id, l]));
}

/** Momentos de luta de uma técnica: [{ luta, momento }] já resolvidos (os que não existem ficam de fora). */
export function lutasDaTecnica(t) {
  return (t?.lutas ?? []).map((x) => {
    const luta = base.lutaPorId.get(x.luta);
    const momento = luta?.momentos?.find((m) => m.ordem === x.momento);
    return luta && momento ? { luta, momento } : null;
  }).filter(Boolean);
}

/** Busca a técnica pelo id; ids antigos (unidos ou renomeados) levam à técnica atual. */
export const tecnica = (id) => base.porId.get(id) ?? base.porId.get(base.redirecionados?.[id]);
export const nomeBloco = (n) => base.blocos.find((b) => b.id === n)?.nome ?? '';
/** 'exame' ou 'evolucao' para uma técnica (ou id de bloco). */
export const faseDe = (t) => base.blocos.find((b) => b.id === (typeof t === 'number' ? t : t.bloco))?.fase ?? 'exame';
export const tecnicasDaFase = (fase) => base.tecnicas.filter((t) => faseDe(t) === fase);
/** Técnicas do exame ligadas a uma técnica da evolução (a base que ela pressupõe). */
export const baseDoExame = (t) => t.conexoes.map(tecnica).filter((x) => x && faseDe(x) === 'exame');
/** Modalidade: 'gi' (depende do kimono), 'nogi' (sem kimono) ou 'ambos'. */
export const NOMES_MODALIDADE = { gi: 'Kimono', nogi: 'Sem kimono', ambos: 'Kimono e sem kimono' };
export const NOMES_FOCO = { todas: 'Tudo', gi: 'Kimono', nogi: 'Sem kimono' };
/** A técnica serve para o foco escolhido? ('ambos' serve para os dois.) */
export const serveNoFoco = (t, foco) => !foco || foco === 'todas' || (foco === 'gi' ? t.modalidade !== 'nogi' : t.modalidade !== 'gi');
export const nomePrincipio = (id) => base.principios.find((p) => p.id === id)?.nome ?? id;
export const principal = (t) => t.principios.find((p) => p.principal)?.id;

const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Extrai o ID de 11 caracteres de um link do YouTube (watch, youtu.be, shorts, embed) ou do próprio ID. */
export function extrairId(texto) {
  const s = (texto || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

// Nomes usados no tatame e em aulas internacionais. Nunca altera o nome da ficha.
// “Figura 4” é o nome antigo da pegada de kimura: não aparece mais, mas a busca continua achando.
const sinonimos = {
  G04: 'figura 4 figura quatro pegada de kimura', L02: 'figura 4 figura quatro pegada de kimura', PE04: 'figura 4 figura quatro pegada de kimura',
  Q06: 'baiana double leg queda duas pernas morote gari',
  Q07: 'single leg queda uma perna one leg',
  NE08: 'defesa single leg one leg whizzer whizer overhook',
  Q11: 'sprawl defesa double leg baiana',
  Q12: 'guilhotina defesa double leg baiana',
  G10: 'ezequiel choke sode guruma jime estrangulamento guarda fechada',
  L09: 'ezequiel choke sode guruma jime estrangulamento cem quilos 100kg lateral',
  M08: 'ezequiel choke sode guruma jime estrangulamento mount montada',
};
// Troca o nome estrangeiro da posição pelo da ficha, do mais longo para o mais curto.
let trocas = { fonte: null };
function nomearPosicoes(s) {
  if (trocas.fonte !== base.sinonimosPosicoes) {
    const mapa = new Map((base.sinonimosPosicoes ?? []).flatMap(p => p.sinonimos.map(x => [normalizar(x), normalizar(p.nome).replace(/-/g, ' ')])));
    const termos = [...mapa.keys()].sort((a, b) => b.length - a.length);
    trocas = { fonte: base.sinonimosPosicoes, mapa, padrao: termos.length ? new RegExp('\\b(?:' + termos.join('|') + ')\\b', 'g') : null };
  }
  return trocas.padrao ? s.replace(trocas.padrao, x => trocas.mapa.get(x)) : s;
}
export const textoBusca = s => nomearPosicoes(normalizar(s).replace(/[-‐-―_]/g, ' ').replace(/['’]/g, ''))
  .replace(/\bno gi\b/g, 'nogi')
  .replace(/\b(?:ezekiel|ezequiel|ezekyel)\b/g, 'ezequiel')
  .replace(/\b(single|double)leg\b/g, '$1 leg')
  .replace(/\barm (?:lock|bar)\b|\barmbar\b/g, 'armlock')
  .replace(/\b(?:defender|defesas|defense|defence)\b/g, 'defesa')
  .replace(/\b(?:de|da|do|dos|das|a|o|contra|como|the|takedown|para|no|na|video|videos)\b/g, ' ')
  .replace(/\s+/g, ' ').trim();

/** Guias em texto que ensinam a defender um ataque. Complementam as técnicas de defesa ligadas. */
export const guiasDefesa = (id) => (base.guias ?? []).filter(g => g.defende?.includes(tecnica(id)?.id ?? id));

// O aluno encontra guias pelo mesmo vocabulário das aulas, sem incluí-los no quiz.
export function buscarGuias(termo, guias = base.guias) {
  const q = textoBusca(termo);
  if (!q) return termo.trim() ? [] : guias;
  const partes = q.split(' ');
  return guias.filter(g => {
    const texto = textoBusca([g.id, g.nome, g.grupo, g.posicao_partida, g.posicao_chegada].join(' '));
    return partes.every(p => texto.includes(p));
  });
}

const apelidosBusca = t => (t.apelidos ?? []).map(textoBusca).join(' ');

/** Ataque citado pelo nome ou apelido dentro de uma frase. O termo mais longo vence; em empate, a posição citada. */
export function ataqueCitado(frase) {
  const q = ' ' + textoBusca(frase) + ' ';
  let melhor = null, nota = 0;
  for (const t of base.tecnicas) {
    if (t.objetivo_tipo !== 'finalizar') continue;
    const nome = t.nome.replace(/\(.*?\)/g, '');
    const termos = [nome, nome.replace(/^Estrangulamento (?:de |do |da )?/i, ''), ...[...t.nome.matchAll(/\((.*?)\)/g)].map(m => m[1]), ...(t.apelidos ?? [])]
      .map(textoBusca).filter(x => x.length > 3);
    const maior = Math.max(0, ...termos.filter(x => q.includes(' ' + x + ' ')).map(x => x.length));
    if (!maior) continue;
    const partida = textoBusca(t.posicao_partida).split(' ').filter(p => p.length > 3 && q.includes(' ' + p + ' ')).length;
    if (maior * 10 + partida > nota) { nota = maior * 10 + partida; melhor = t; }
  }
  return melhor;
}

/* A interface fornece os vídeos pessoais do aluno. A busca de catálogo funciona sem estado. */
export function buscar(termo, limite = 30, videosCustom = {}) {
  const texto = termo.trim();
  const codigo = extrairId(texto);
  if (codigo) {
    const relacionadas = base.tecnicas.filter(t =>
      videosCustom[t.id] === codigo || t.videos?.some(v => v.youtube_id === codigo));
    if (codigo !== texto || relacionadas.length) return relacionadas.slice(0, limite);
  }
  const literal = normalizar(texto);
  const leitura = interpretar(texto);
  const q = textoBusca(leitura.termo) || normalizar(texto);
  // Uma defesa ausente para uma posição específica não deve virar uma
  // recomendação de ataque ou defesa de outra posição.
  const semDefesa = leitura.intencao === 'defesa' && leitura.ataques.length && !leitura.alvos.length;
  if (!q) return base.tecnicas.slice(0, limite);
  const partes = q.split(/\s+/);
  // Uma busca por defesa também encontra a resposta vinculada ao ataque.
  const respostas = new Map();
  for (const ataque of base.tecnicas) {
    for (const l of ataque.ligacoes ?? []) {
      if (l.tipo !== 'defesa') continue;
      const nomes = respostas.get(l.id) ?? [];
      nomes.push(textoBusca(ataque.nome));
      respostas.set(l.id, nomes);
    }
  }
  const pontuar = (t) => {
    if (normalizar(t.nome) === literal) return 101;
    if (semDefesa) return -1;
    const prioridade = leitura.alvos.indexOf(t.id);
    if (prioridade !== -1) return 80 - prioridade;
    if (leitura.alvos.length && leitura.intencao === 'defesa') return -1;
    if (leitura.intencao === 'passagem' && leitura.alvos.length && t.objetivo_tipo !== 'passar') return -1;
    if (t.id.toLowerCase() === q) return 100;
    const nome = textoBusca(t.nome);
    const extra = textoBusca(`${t.id} ${nomeBloco(t.bloco)} ${t.posicao_partida} ${t.posicao_chegada}`);
    const termos = nome + ' ' + (sinonimos[t.id] ?? '') + ' ' + apelidosBusca(t);
    const contem = (campo) => partes.every(p => campo.includes(p));
    if (nome === q) return 90;
    if (t.apelidos?.some(a => textoBusca(a) === q)) return 60;
    if (contem(termos)) return 30 + (nome.startsWith(q) ? 4 : 0) + partes.filter(p => nome.includes(p)).length;
    const defesa = partes.includes('defesa');
    if (defesa && !partes.includes('x') && (partes.includes('single') || partes.includes('double'))) return -1;
    if (defesa && respostas.get(t.id)?.some(alvo => contem('defesa ' + alvo))) return 29;
    if (contem(termos + ' ' + extra)) return 10 + partes.filter(p => nome.includes(p)).length;
    return -1;
  };
  return base.tecnicas
    .map((t) => [t, pontuar(t)])
    .filter(([, s]) => s >= 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([t]) => t);
}
