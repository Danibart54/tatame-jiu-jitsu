// Base de técnicas (somente leitura), carregada dos arquivos JSON em /data.

export const base = {
  versao: '',
  blocos: [],
  fases: [],
  principios: [],
  tecnicas: [],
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

export async function carregarBase() {
  // lutas.json e novidades.json são opcionais: sem eles o app segue sem lutas e sem novidades.
  const opcional = (url) => fetch(url).then((r) => (r.ok ? r.json() : [])).then((x) => (Array.isArray(x) ? x : [])).catch(() => []);
  const objeto = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [t, tr, lutas, novidades, posicoes] = await Promise.all([
    fetch('data/tecnicas.json').then((r) => r.json()),
    fetch('data/trilhas.json').then((r) => r.json()),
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

/* A interface fornece os vídeos pessoais do aluno. A busca de catálogo funciona sem estado. */
export function buscar(termo, limite = 30, videosCustom = {}) {
  const texto = termo.trim();
  const codigo = extrairId(texto);
  if (codigo) {
    const relacionadas = base.tecnicas.filter(t =>
      videosCustom[t.id] === codigo || t.videos?.some(v => v.youtube_id === codigo));
    if (codigo !== texto || relacionadas.length) return relacionadas.slice(0, limite);
  }
  const q = normalizar(texto);
  if (!q) return base.tecnicas.slice(0, limite);
  const partes = q.split(/\s+/);
  const pontuar = (t) => {
    if (t.id.toLowerCase() === q) return 100;
    const nome = normalizar(t.nome);
    const extra = normalizar(`${t.id} ${nomeBloco(t.bloco)} ${t.posicao_partida} ${t.posicao_chegada}`);
    if (!partes.every((p) => nome.includes(p) || extra.includes(p))) return -1;
    return (nome.startsWith(q) ? 3 : 0) + (nome.includes(q) ? 2 : 0) + partes.filter((p) => nome.includes(p)).length;
  };
  return base.tecnicas
    .map((t) => [t, pontuar(t)])
    .filter(([, s]) => s >= 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([t]) => t);
}
