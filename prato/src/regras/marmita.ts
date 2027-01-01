// A ordem de cozinhar: o que demora vai primeiro, e as mãos só fazem uma coisa por vez.
// Os tempos são de cozinha comum, para planejar. Quem manda é o ponto da comida: a tela avisa.
import type { Sessao } from './preparo.ts';

export type Fogo = 'forno' | 'pressao' | 'boca' | 'frigideira';
/** maos: minutos em que você fica ocupado; total: até ficar pronto; lote: gramas por vez na frigideira. */
interface Modo { fogo: Fogo; maos: number; total: number; como: string; lote?: number }
export interface Passo { id: string; nome: string; gramas: number; cru: boolean; fogo: Fogo; inicio: number; fim: number; como: string }
export interface Cozinha { antes: string[]; passos: Passo[]; total: number; depois: string[] }

/** Quantas coisas cabem ao mesmo tempo em cada lugar. */
export const CABEM: Record<Fogo, number> = { forno: 2, pressao: 1, boca: 3, frigideira: 1 };
export const ONDE: Record<Fogo, string> = { forno: 'Forno', pressao: 'Panela de pressão', boca: 'Panela', frigideira: 'Frigideira' };
const l = (s: string) => s.split(' ');
const M = (ids: string, modo: Modo): [string, Modo][] => l(ids).map((id) => [id, modo]);
const MODOS = new Map<string, Modo>([
  ...M('t561 t567 t569 u60', { fogo: 'pressao', maos: 5, total: 40, como: 'Troque a água do molho e conte 25 minutos depois que a pressão pegar. Tempere no fim.' }),
  ...M('t563 u13', { fogo: 'pressao', maos: 5, total: 35, como: 'Troque a água do molho e conte 20 minutos depois que a pressão pegar.' }),
  ...M('t577', { fogo: 'boca', maos: 5, total: 30, como: 'Não precisa de molho. Cozinhe em água fervente até ficar macia.' }),
  ...M('t3 u59', { fogo: 'boca', maos: 5, total: 25, como: 'Refogue com alho, ponha o dobro de água e tampe em fogo baixo.' }),
  ...M('t1', { fogo: 'boca', maos: 5, total: 45, como: 'Refogue com alho, ponha o triplo de água e tampe em fogo baixo.' }),
  ...M('u12', { fogo: 'boca', maos: 5, total: 20, como: 'Lave bem, ponha o dobro de água e tampe em fogo baixo.' }),
  ...M('u8 u61 u69', { fogo: 'boca', maos: 5, total: 20, como: 'Tire um minuto antes do ponto: ele cozinha mais ao esquentar.' }),
  ...M('t88 t91 t86 t102', { fogo: 'boca', maos: 8, total: 35, como: 'Corte em pedaços iguais e cozinhe até o garfo entrar.' }),
  ...M('t129', { fogo: 'pressao', maos: 8, total: 35, como: 'Descasque, tire o fio do meio e conte 20 minutos depois que a pressão pegar.' }),
  ...M('u33', { fogo: 'boca', maos: 12, total: 40, como: 'Cozinhe a batata, amasse ainda quente e junte o leite aos poucos.' }),
  ...M('u31 u87', { fogo: 'forno', maos: 8, total: 50, como: 'Forno a 200 °C. Corte em cubos, azeite e sal; vire na metade.' }),
  ...M('t62', { fogo: 'boca', maos: 20, total: 25, como: 'Mexa sempre, até soltar do fundo da panela.' }),
  ...M('t326', { fogo: 'boca', maos: 15, total: 20, como: 'Panela bem quente, sem mexer no começo, para dourar. Depois o tempero.' }),
  ...M('t413 t403 t398', { fogo: 'forno', maos: 8, total: 55, como: 'Forno a 200 °C. Está pronto quando o caldo sai claro, sem rosa perto do osso.' }),
  ...M('t408', { fogo: 'boca', maos: 5, total: 30, como: 'Cozinhe com água até cobrir. Desfie morno.' }),
  ...M('t425 t432 t435', { fogo: 'forno', maos: 10, total: 90, como: 'Forno a 180 °C, coberto com papel-alumínio na primeira hora. Espere 10 minutos para fatiar.' }),
  ...M('u32 t301 t318 t315 t313', { fogo: 'forno', maos: 5, total: 25, como: 'Forno a 200 °C. Está pronto quando solta em lascas.' }),
  ...M('t371 t363 t328', { fogo: 'pressao', maos: 10, total: 55, como: 'Doure a carne antes de tampar e conte 35 minutos depois que a pressão pegar.' }),
  ...M('t384', { fogo: 'pressao', maos: 8, total: 40, como: 'Jogue fora a água do molho e conte 25 minutos depois que a pressão pegar. Desfie.' }),
  ...M('t280', { fogo: 'boca', maos: 15, total: 25, como: 'Jogue fora a água do molho, afervente, desfie e refogue.' }),
  ...M('t284', { fogo: 'frigideira', maos: 8, total: 8, lote: 500, como: 'Dois minutos de cada lado, em fogo alto. Mais que isso endurece.' }),
  ...M('r76', { fogo: 'boca', maos: 12, total: 20, como: 'Hidrate em água quente por 10 minutos, esprema bem e refogue.' }),
  ...M('t538 t537', { fogo: 'boca', maos: 20, total: 30, como: 'Doure a carne, junte o molho e deixe o creme para o fim, sem ferver.' }),
  ...M('r18', { fogo: 'frigideira', maos: 25, total: 25, lote: 900, como: 'Faça o recheio primeiro; depois as massas, uma a uma.' }),
  ...M('t64 t68 t95 t97', { fogo: 'forno', maos: 8, total: 40, como: 'Forno a 200 °C, em cubos, com azeite e sal.' }),
  ...M('t100 t109 t118 t112 t162 t546 t560 u54 u55', { fogo: 'boca', maos: 8, total: 15, como: 'No vapor, tirando ainda firme: cozinha mais ao esquentar.' }),
  ...M('t72 t116 t120 u53', { fogo: 'boca', maos: 10, total: 10, como: 'Refogue rápido com alho, em fogo alto, para não soltar água.' }),
]);
/** O que não está na lista: grelhado de frigideira para carne, panela para o resto. */
const COMUM: Modo = { fogo: 'boca', maos: 10, total: 30, como: 'Cozinhe até ficar macio.' };
const GRELHADO: Modo = { fogo: 'frigideira', maos: 12, total: 12, lote: 500, como: 'Frigideira bem quente e poucos pedaços por vez. Frango e porco, sem nada rosa por dentro.' };
const modoDe = (id: string, nome: string): Modo => MODOS.get(id) ?? (/grelhad|bife|hambúrguer|linguiça|bisteca/i.test(nome) ? GRELHADO : COMUM);

const MOLHO = l('t561 t567 t569 u60 t563 u13'), SAL = l('t384 t280');
export function ordemDeCozinhar(s: Sessao): Cozinha {
  const livres = Object.fromEntries((Object.keys(CABEM) as Fogo[]).map((f) => [f, Array<number>(CABEM[f]).fill(0)])) as Record<Fogo, number[]>;
  const fila = s.panelas.map((p) => {
    const m = modoDe(p.alimentoId, p.nome), vezes = m.lote ? Math.max(1, Math.ceil((p.cru?.gramas ?? p.gramas) / m.lote)) : 1;
    return { p, m, maos: m.maos * vezes, total: m.total * vezes };
  }).sort((a, b) => (b.total - b.maos) - (a.total - a.maos) || b.total - a.total);
  let maos = 0;
  const passos: Passo[] = [], faltam = [...fila];
  // A cada vez, entre os que podem começar mais cedo, o que cozinha sozinho por mais tempo.
  while (faltam.length) {
    const inicio = (x: (typeof fila)[number]) => Math.max(maos, Math.min(...livres[x.m.fogo]));
    const cedo = Math.min(...faltam.map(inicio)), i = faltam.findIndex((x) => inicio(x) === cedo), { p, m, maos: ocupa, total } = faltam.splice(i, 1)[0];
    const lugar = livres[m.fogo], fim = cedo + total;
    lugar[lugar.indexOf(Math.min(...lugar))] = fim; maos = cedo + ocupa;
    passos.push({ id: p.alimentoId, nome: p.cru?.nome ?? p.nome, gramas: p.cru?.gramas ?? p.gramas, cru: !!p.cru, fogo: m.fogo, inicio: cedo, fim, como: m.como });
  }
  const tem = (ids: string[]) => s.panelas.some((p) => ids.includes(p.alimentoId)), antes: string[] = [], depois: string[] = [];
  if (tem(MOLHO)) antes.push('Deixe o feijão ou o grão-de-bico de molho à noite.');
  if (tem(SAL)) antes.push('Deixe a carne-seca ou o bacalhau de molho na geladeira, trocando a água.');
  if (s.potes.some((p) => p.itens.some((i) => i.grupo === 'prato'))) antes.push('Passe a carne congelada do congelador para a geladeira.');
  const congelados = [...new Set(s.potes.filter((p) => p.congelar).map((p) => p.dia.toLowerCase()))];
  if (congelados.length) depois.push(`Na noite anterior, passe do congelador para a geladeira os potes de ${congelados.join(' e ')}.`);
  return { antes, passos, total: Math.max(0, ...passos.map((x) => x.fim)), depois };
}

/** O que dá na mesma no prato, mas na cozinha é outra panela. */
const FAMILIAS: [string, string[]][] = [['arroz', l('t3 t1 u59')], ['feijão', l('t561 t567 t569 t563 u60')], ['macarrão', l('u8 u61 u69')]];
export interface Junta { nomes: string[]; trocas: Record<string, string> }
/** Dois feijões para poucas porções viram um só: o que já tem mais. Sai como troca do cardápio, e a lista de compras acompanha. */
export function juntarPanelas(s: Sessao): Junta {
  const itens = s.potes.flatMap((p) => p.itens), nomes: string[] = [], trocas: Record<string, string> = {};
  for (const [nome, ids] of FAMILIAS) {
    const deles = itens.filter((i) => ids.includes(i.alimentoId)), soma = new Map<string, number>();
    for (const i of deles) soma.set(i.alimentoId, (soma.get(i.alimentoId) ?? 0) + i.gramas);
    if (soma.size < 2) continue;
    // Só vale o que cabe em todas as refeições: quem evita glúten ou trocou à mão não perde a escolha.
    const fica = [...soma].sort((a, b) => b[1] - a[1]).map(([id]) => id).find((id) => deles.every((i) => i.alimentoId === id || i.opcoes.includes(id)));
    if (!fica) continue;
    nomes.push(nome);
    for (const i of deles) if (i.alimentoId !== fica) trocas[i.chave] = fica;
  }
  return { nomes, trocas };
}
