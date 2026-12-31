// Seu ano: o que os registros somam de janeiro a dezembro. Função pura; sem meta, nota ou comparação com ninguém.
import type { Dia } from '../../../prato/src/tipos.ts';

export interface FontesDoAno { ano: string; treinos: { data: Dia; duracaoMin?: number }[]; dominadas: Dia[]; quiz: { acertos: number; perguntas: number; dias: string[] }; golpes: [nome: string, n: number][]; diasDeComida: Dia[]; cardioMin: number; pesos: { data: Dia; peso: number }[]; cintura: { data: Dia; valor: number }[]; gordura: { data: Dia; valor: number }[] }
export interface Ano { ano: string; vazio: boolean; treinos: number; horas: number; meses: number[]; melhorMes: { nome: string; n: number } | null; maiorSequencia: number; dominadas: number; perguntas: number; acerto: number | null; golpes: [string, number][]; diasDeComida: number; cardioMin: number; corpo: [nome: string, valor: string][] }
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('pt-BR'), n0 = (x: number) => Math.round(x).toLocaleString('pt-BR'), semanaDe = (d: Dia) => Math.floor((Date.parse(`${d}T12:00:00Z`) / 864e5 + 3) / 7);
const foi = (l: { data: Dia; valor: number }[], u: string): string | null => (l.length < 2 ? null : `${n1(l[0].valor)} → ${n1(l.at(-1)!.valor)} ${u}`);

export function resumirAno(f: FontesDoAno): Ano {
  const dentro = <T extends { data: Dia }>(l: T[]) => l.filter((x) => x.data.startsWith(f.ano)).sort((a, b) => (a.data < b.data ? -1 : 1)), t = dentro(f.treinos), meses = MESES.map((_, i) => t.filter((x) => +x.data.slice(5, 7) === i + 1).length), max = Math.max(...meses), semanas = [...new Set(t.map((x) => semanaDe(x.data)))];
  let maior = 0, atual = 0; semanas.forEach((s, i) => { atual = i && semanas[i - 1] === s - 1 ? atual + 1 : 1; maior = Math.max(maior, atual); });
  const corpo = ([['Peso', foi(dentro(f.pesos).map((x) => ({ data: x.data, valor: x.peso })), 'kg')], ['Cintura', foi(dentro(f.cintura), 'cm')], ['Gordura', foi(dentro(f.gordura), '%')]] as [string, string | null][]).filter((x): x is [string, string] => !!x[1]);
  const dias = new Set(f.diasDeComida.filter((d) => d.startsWith(f.ano))).size, dominadas = f.dominadas.filter((d) => d.startsWith(f.ano)).length;
  return { ano: f.ano, vazio: !t.length && !dias && !f.quiz.perguntas, treinos: t.length, horas: t.reduce((s, x) => s + (Number(x.duracaoMin) || 0), 0) / 60, meses, melhorMes: max ? { nome: MESES[meses.indexOf(max)], n: max } : null, maiorSequencia: maior, dominadas, perguntas: f.quiz.perguntas, acerto: f.quiz.perguntas ? f.quiz.acertos / f.quiz.perguntas : null, golpes: f.golpes.slice(0, 3), diasDeComida: dias, cardioMin: f.cardioMin, corpo };
}
export const textoDoAno = (a: Ano) => [`Meu ${a.ano} no jiu-jitsu`, a.treinos && `${n0(a.treinos)} treinos e ${n0(a.horas)} horas de tatame`, a.maiorSequencia > 1 && `${a.maiorSequencia} semanas seguidas treinando`, a.dominadas && `${n0(a.dominadas)} ${a.dominadas === 1 ? 'técnica dominada' : 'técnicas dominadas'}`, a.perguntas && `${n0(a.perguntas)} perguntas respondidas, ${n0(100 * (a.acerto ?? 0))}% certas`, a.golpes.length && `Mais encaixei: ${a.golpes.map(([n, v]) => `${n} (${v}×)`).join(', ')}`, a.diasDeComida && `${n0(a.diasDeComida)} dias de comida anotada`].filter(Boolean).join('\n');
