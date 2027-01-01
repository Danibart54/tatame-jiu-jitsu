// Base de alimentos (TACO + USDA + os seus) e a busca por nome, do jeito que a gente fala.
import type { Alimento, AlimentoMeu, ComId, Nutrientes, Porcao } from '../tipos.ts';

interface Entrada { x: Alimento; nomes: string[]; partes: Set<string>; principal: string }
let base: Alimento[] = [], porId = new Map<string, Alimento>(), indice: Entrada[] = [];

export const simples = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
const LIGACAO = new Set(['de', 'do', 'da', 'dos', 'das', 'a', 'o', 'as', 'os', 'ao', 'com', 'sem', 'em', 'no', 'na', 'e', 'um', 'uma', 'tipo', 'meu', 'minha']);
/** Singular aproximado: ovos → ovo, paes → pao, feijoes → feijao. */
const raiz = (p: string) => (p.length < 4 ? p : /(oes|aes)$/.test(p) ? `${p.slice(0, -3)}ao` : /(r|z)es$/.test(p) ? p.slice(0, -2) : /ns$/.test(p) ? `${p.slice(0, -2)}m` : /[aeiou]s$/.test(p) ? p.slice(0, -1) : p);
export const palavras = (s: string) => simples(s).split(' ').filter((p) => p && !LIGACAO.has(p)).map(raiz);
const chave = (s: string) => palavras(s).join(' ');

export function definirBase(lista: Alimento[]) { base = lista; montar([]); }
/** Refaz o índice com os alimentos que você cadastrou, que vêm primeiro. */
export function montar(meus: ComId<AlimentoMeu>[]) {
  const seus: Alimento[] = meus.map((m) => ({ id: m.id, n: m.nome, g: [m.kcal, m.p, m.c, m.g, m.fibra], a: [], d: m.porcao, m: { 'porção': m.porcao, unidade: m.porcao }, meu: true, codigo: m.codigo }));
  const todos = [...seus, ...base];
  porId = new Map(todos.map((x) => [x.id, x]));
  indice = todos.map((x) => ({ x, nomes: [x.n, ...(x.a ?? [])].map(chave), partes: new Set([x.n, x.t ?? '', ...(x.a ?? [])].flatMap(palavras)), principal: palavras(x.t ?? x.n)[0] }));
}
export const alimento = (id: string) => porId.get(id);
export const porCodigo = (codigo: string) => (codigo ? [...porId.values()].find((x) => x.codigo === codigo) : undefined);

function pontos({ x, nomes, partes, principal }: Entrada, q: string[], alvo: string) {
  if (nomes.includes(alvo)) return 100 + (x.meu ? 5 : 0);
  let n = 0;
  for (const p of q) {
    if (partes.has(p)) n += 1;
    else if (p.length >= 3 && [...partes].some((y) => y.startsWith(p))) n += 0.7;
  }
  if (!n) return 0;
  // Palavra certa em nome curto vale mais: "arroz" acha arroz cozido antes de bolinho de arroz.
  return n / q.length * 60 + (nomes.some((y) => y.startsWith(alvo)) ? 12 : 0) + (principal && q.includes(principal) ? 8 : 0) + (x.a ? 5 : 0) + (x.meu ? 6 : 0) - Math.min(10, partes.size) - (/ cr[ua]\b/.test(simples(x.t)) && !q.some((p) => /^cru|^cra/.test(p)) && !/frutas|verduras/i.test(x.cat ?? '') ? 10 : 0);
}
/** [{ alimento, certeza }] do melhor para o pior. certeza 1 = nome exato. */
export function buscar(texto: string, max = 12): { alimento: Alimento; certeza: number }[] {
  const q = palavras(texto), alvo = q.join(' ');
  if (!q.length) return [];
  // Nome igual letra por letra vem antes: “com gordura” e “sem gordura” só diferem em palavras de ligação.
  const igual = simples(texto);
  return indice.map((i) => ({ alimento: i.x, p: pontos(i, q, alvo) + (simples(i.x.n) === igual ? 50 : 0) })).filter((r) => r.p > 12).sort((a, b) => b.p - a.p || a.alimento.n.length - b.alimento.n.length).slice(0, max)
    .map((r) => ({ alimento: r.alimento, certeza: r.p >= 100 ? 1 : Math.min(0.95, r.p / 80) }));
}

/** Nutrientes de uma quantidade. */
export function calcular(a: Alimento, gramas: number): Nutrientes {
  const f = gramas / 100, r = (x: number) => Math.round(x * f * 10) / 10;
  return { kcal: Math.round(a.g[0] * f), p: r(a.g[1]), c: r(a.g[2]), g: r(a.g[3]), fibra: r(a.g[4]) };
}
export const item = (a: Alimento, gramas: number): Porcao => ({ alimentoId: a.id, nome: a.n, gramas: Math.round(gramas * 10) / 10, ...calcular(a, gramas) });
/** Gramas em medida de cozinha: "3 unidades", "4 colheres de sopa". Vazio quando não há medida que ajude. */
export function emMedida(a: Alimento | undefined, gramas: number): string {
  const m = a?.m ?? {}, plural = (n: number, x: string) => (n <= 1 ? x : /^(.*?)( .*)?$/.exec(x)!.slice(1).map((y, i) => (i ? y ?? '' : /r$/.test(y) ? `${y}es` : /ção$/.test(y) ? `${y.slice(0, -2)}ões` : `${y}s`)).join(''));
  const masculino = (x: string) => /^(filé|pote|scoop|copo)/.test(x), meio = (x: string) => (masculino(x) ? 'meio' : 'meia');
  for (const [nome, tolera] of [['unidade', 0.12], ['fatia', 0.12], ['filé', 0.15], ['lata', 0.1], ['pote', 0.1], ['scoop', 0.12], ['concha', 0.15], ['copo', 0.1], ['folha', 0.3], ['colher de sopa', 0.3]] as const) {
    if (!m[nome] || (nome === 'colher de sopa' && m.folha)) continue;
    const q = Math.round(gramas / m[nome] * 2) / 2;
    if (q >= 0.5 && q <= (nome === 'colher de sopa' ? 14 : 8) && Math.abs(q * m[nome] - gramas) <= m[nome] * tolera + 1) return q === 0.5 ? `${meio(nome)} ${nome}` : `${Math.floor(q)} ${plural(Math.floor(q), nome)}${q % 1 ? ` e ${meio(nome)}` : ''}`;
  }
  return '';
}
// Aproximações culinárias em g/ml. Produtos cadastrados pelo rótulo preservam a unidade declarada.
export function densidade(a: Alimento): number | undefined {
  if (a.meu) return;
  const nome = simples(a.n);
  if (/^(azeite|oleo)\b/.test(nome)) return 0.92;
  if (/^mel( de abelha)?$/.test(nome)) return 1.42;
  if (/^leite (integral|semidesnatado|desnatado)$/.test(nome)) return 1.03;
  if (/^(agua|cafe|cha|suco|refrigerante)\b/.test(nome)) return 1;
}
/** Medidas de um alimento para escolher na tela: [[nome, gramas]]. Grama sempre existe. */
export const medidasDe = (a: Alimento): [string, number][] => [['g', 1], ...(densidade(a) ? [['ml', densidade(a)!] as [string,number]] : []), ...Object.entries(a?.m ?? {})];

export const catalogoAtual = () => [...porId.values()];
