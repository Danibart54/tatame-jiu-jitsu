// Cardápio que aprende: olha quatro semanas de diário e propõe pôr o que a pessoa repete e tirar o que ela nunca come.
// Só propõe. Os cortes (quantos dias, quantas vezes) são escolhas nossas, altos de propósito para não falar sem base.
import type { ComId, Comida, Dia, DiaSemana, Perfil, Porcao, Pronta, RefeicaoId } from '../tipos.ts';
import { diferencaDias, inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import { DIAS, podeTirar, refeicoesDoDia } from './cardapio.ts';

export const JANELA = 28, MINIMO = 12, REPETE = 4;
export type Aprendido =
  | { tipo: 'por'; id: string; titulo: string; motivo: string; refeicao: RefeicaoId; itens: Porcao[]; dias: string[] }
  | { tipo: 'tirar'; id: string; titulo: string; motivo: string; alimentoId: string }
  | { tipo: 'menos'; id: string; titulo: string; motivo: string; refeicoesDia: 3 | 4 | 5 };
interface Fontes { hoje: Dia; comidas: ComId<Comida>[]; semana: DiaSemana[]; perfil: Perfil; prontas: ComId<Pronta>[]; nomeRefeicao: (r: string) => string }

// "Peito de frango grelhado" e "Frango desfiado" são a mesma escolha: basta uma palavra em comum para não dizer que a pessoa nunca come.
const VAZIAS = new Set(['cozido', 'cozida', 'grelhado', 'grelhada', 'assado', 'assada', 'refogado', 'refogada', 'branco', 'integral', 'magro', 'magra', 'light', 'desnatado', 'caseiro', 'pele', 'para', 'peito', 'natural', 'fresco', 'inteiro']);
const palavras = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/).map((w) => w.replace(/s$/, '')).filter((w) => w.length >= 3 && !VAZIAS.has(w));
const meio = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const chave = (itens: { alimentoId: string }[]) => [...new Set(itens.map((i) => i.alimentoId))].sort().join('+');

export function aprender({ hoje, comidas, semana, perfil, prontas, nomeRefeicao }: Fontes): Aprendido[] {
  const desde = somarDias(hoje, -JANELA), dias = new Map<Dia, Map<RefeicaoId, ComId<Comida>[]>>();
  for (const c of comidas) if (c.data >= desde && c.data < hoje) { const d = dias.get(c.data) ?? new Map<RefeicaoId, ComId<Comida>[]>(); d.set(c.refeicao, [...(d.get(c.refeicao) ?? []), c]); dias.set(c.data, d); }
  // Dia com uma anotação só não diz o que a pessoa deixou de comer.
  const cheios = [...dias].filter(([, d]) => d.size >= 2);
  if (cheios.length < MINIMO) return [];
  const l: (Aprendido & { forca: number })[] = [], usa = refeicoesDoDia(perfil.refeicoesDia);

  // 1. A refeição que se repete e não está no cardápio.
  for (const refeicao of usa) {
    const vezes = new Map<string, { data: Dia; itens: ComId<Comida>[] }[]>();
    for (const [data, d] of dias) { const itens = (d.get(refeicao) ?? []).filter((i) => i.alimentoId && i.gramas > 0 && i.origem !== 'cardapio' && i.origem !== 'fora'); if (itens.length && itens.length === d.get(refeicao)!.length) vezes.set(chave(itens), [...(vezes.get(chave(itens)) ?? []), { data, itens }]); }
    const conhecidas = new Set([...semana.flatMap((s) => s.refeicoes.filter((r) => r.id === refeicao).map((r) => chave(r.itens))), ...prontas.map((p) => chave(p.itens))]);
    const [k, v] = [...vezes].filter(([x]) => !conhecidas.has(x)).sort((a, b) => b[1].length - a[1].length)[0] ?? [];
    if (!k || !v || v.length < REPETE) continue;
    const itens = [...new Map(v.at(-1)!.itens.map((i) => [i.alimentoId, i])).values()].map((i): Porcao => { const g = meio(v.map((x) => x.itens.filter((y) => y.alimentoId === i.alimentoId).reduce((s, y) => s + y.gramas, 0))), f = g / i.gramas, r = (x: number) => Math.round(x * f * 10) / 10; return { alimentoId: i.alimentoId, nome: i.nome, gramas: Math.round(g), kcal: Math.round(i.kcal * f), p: r(i.p), c: r(i.c), g: r(i.g), fibra: r(i.fibra) }; });
    // Só arroz no jantar é anotação pela metade, não uma refeição para repetir.
    if (itens.reduce((s, i) => s + i.kcal, 0) < 80 || (itens.length < 2 && ['almoco', 'jantar'].includes(refeicao))) continue;
    const conta = DIAS.map(([id], i) => [id, v.filter((x) => diferencaDias(inicioSemana(x.data), x.data) === i).length] as const).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
    l.push({ tipo: 'por', id: `por:${refeicao}:${k}`, forca: v.length, refeicao, itens, dias: DIAS.map(([id]) => id).filter((id) => conta.includes(id)), titulo: `Pôr o seu ${nomeRefeicao(refeicao).toLowerCase()} no cardápio`, motivo: `${nomeRefeicao(refeicao)} com ${itens.map((i) => i.nome.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1')}: ${v.length} vezes em quatro semanas.` });
  }
  // 2. A refeição que quase nunca acontece, se for justamente a que sai ao diminuir.
  const n = perfil.refeicoesDia - 1;
  if (n >= 3) {
    const sai = usa.filter((r) => !refeicoesDoDia(n as 3 | 4).includes(r)), com = cheios.filter(([, d]) => d.has(sai[0])).length;
    if (sai.length === 1 && com <= cheios.length * 0.15) l.push({ tipo: 'menos', id: `menos:${n}`, forca: 9, refeicoesDia: n as 3 | 4, titulo: `Passar para ${n} refeições`, motivo: `${nomeRefeicao(sai[0])} apareceu em ${com} de ${cheios.length} dias anotados. As calorias do dia continuam iguais, divididas nas outras.` });
  }
  // 3. A comida que o cardápio insiste em pôr e nunca foi para o prato.
  const comeu = new Set([...dias.values()].flatMap((d) => [...d.values()].flat()).flatMap((c) => palavras(c.nome))), plano = new Map<string, { nome: string; dias: Set<string> }>();
  for (const s of semana) for (const r of s.refeicoes) for (const i of r.itens) if (i.opcoes.length > 1 && ['prato', 'manha', 'tarde', 'carbo', 'feijao'].includes(i.grupo)) { const x = plano.get(i.alimentoId) ?? { nome: i.nome, dias: new Set<string>() }; x.dias.add(s.id); plano.set(i.alimentoId, x); }
  const nunca = [...plano].filter(([id, x]) => x.dias.size >= 2 && palavras(x.nome).length && !palavras(x.nome).some((w) => comeu.has(w)) && podeTirar(id, perfil.evitar)).sort((a, b) => b[1].dias.size - a[1].dias.size).slice(0, 2);
  for (const [id, x] of nunca) l.push({ tipo: 'tirar', id: `tirar:${id}`, forca: x.dias.size, alimentoId: id, titulo: `Tirar ${x.nome.toLowerCase()} do cardápio`, motivo: `Está em ${x.dias.size} dias da semana, e você não anotou nenhuma vez em ${cheios.length} dias.` });
  // Uma refeição de cada vez: três propostas iguais viram ruído.
  const boas = l.filter((x) => !perfil.dispensadas.includes(x.id)).sort((a, b) => b.forca - a.forca), umaSo = boas.find((x) => x.tipo === 'por');
  return boas.filter((x) => x.tipo !== 'por' || x === umaSo).slice(0, 3).map(({ forca: _f, ...x }) => x);
}
