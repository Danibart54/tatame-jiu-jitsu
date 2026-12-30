// Cardio: gasto por atividade, meta da semana e o que ele muda na comida do dia. Funções puras; fontes em fontes.ts.
import type { Atividade, Cardio, Dia, NivelCardio, Plano } from '../tipos.ts';
import { inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import { FICA } from './corpo.ts';
import { DEFICIT_MAXIMO, KCAL_POR_KG, RITMOS } from './plano.ts';

/** MET do Compêndio de 2024. Cada atividade só tem os ritmos que a tabela traz. “Outro” é o meio das faixas moderada e vigorosa. */
export const ATIVIDADES: Record<Atividade, { nome: string; niveis: [NivelCardio, string, number][] }> = {
  caminhada: { nome: 'Caminhada', niveis: [['leve', 'Leve, 4 km/h', 3], ['moderado', 'Normal, 5 km/h', 3.8], ['forte', 'Rápida, 6 km/h', 4.8]] },
  corrida: { nome: 'Corrida', niveis: [['leve', 'Trote', 7.5], ['moderado', '8 km/h', 8.5], ['forte', '10 km/h', 9.3]] },
  bicicleta: { nome: 'Bicicleta na rua', niveis: [['leve', 'Leve, 16 a 19 km/h', 6.8], ['moderado', 'Média, 20 a 22 km/h', 8], ['forte', 'Forte, 23 a 25 km/h', 10]] },
  ergometrica: { nome: 'Bicicleta parada', niveis: [['moderado', 'Moderado', 6], ['forte', 'Forte ou spinning', 9]] },
  eliptico: { nome: 'Elíptico', niveis: [['moderado', 'Moderado', 5], ['forte', 'Forte', 9]] },
  remo: { nome: 'Remo na máquina', niveis: [['moderado', 'Moderado', 5], ['forte', 'Forte', 7.5]] },
  escada: { nome: 'Escada na máquina', niveis: [['forte', 'Contínuo', 9.3]] },
  corda: { nome: 'Pular corda', niveis: [['leve', 'Devagar', 8.3], ['moderado', 'Médio', 11.8], ['forte', 'Rápido', 12.3]] },
  natacao: { nome: 'Natação', niveis: [['leve', 'Sem pressa', 5.8], ['forte', 'Forte', 9.8]] },
  outro: { nome: 'Outro', niveis: [['moderado', 'Dá para conversar', 4.5], ['forte', 'Só frases curtas', 7]] },
};
/** O ritmo pedido ou, se a atividade não tem, o mais perto dele. */
export const nivelDe = (a: Atividade, n: NivelCardio) => { const l = ATIVIDADES[a].niveis; return l.find(([k]) => k === n) ?? l.find(([k]) => k === 'moderado') ?? l[0]; };

/** O que a sessão gastou além do repouso, em kcal. */
export const gastoCardio = (peso: number, minutos: number, met: number) => Math.round((met - 1) * peso * minutos / 60);
/** Minutos que contam para a meta, em ritmo moderado: de 6 MET para cima, cada minuto vale dois (OMS). */
export const vale = (c: Pick<Cardio, 'atividade' | 'nivel' | 'minutos'>) => c.minutos * (nivelDe(c.atividade, c.nivel)[2] >= 6 ? 2 : 1);

export interface SemanaCardio { seg: Dia; vezes: number; minutos: number; vale: number; kcal: number }
export function semanaCardio(lista: Cardio[], data: Dia): SemanaCardio {
  const seg = inicioSemana(data), fim = somarDias(seg, 6), l = lista.filter((c) => c.data >= seg && c.data <= fim);
  return { seg, vezes: l.length, minutos: l.reduce((s, c) => s + c.minutos, 0), vale: l.reduce((s, c) => s + vale(c), 0), kcal: l.reduce((s, c) => s + c.kcal, 0) };
}
/** Como dividir o que falta: sessões de até 45 minutos, em múltiplos de 5. */
export function dividir(falta: number) { const vezes = Math.max(1, Math.ceil(falta / 45)); return { vezes, minutos: Math.max(10, Math.ceil(falta / vezes / 5) * 5) }; }

/**
 * Quanto do cardio volta para o prato no mesmo dia, em kcal.
 * O corpo compensa parte do gasto (FICA). Quem quer perder gordura usa o resto para perder, mas só até o corte seguro: o que passa disso vira comida.
 * O piso vale sempre: a energia que sobra depois do exercício não desce dele.
 * Com o gasto medido em você, o cardio de costume já está na conta e não soma de novo.
 */
export function devolver(p: Plano, kcal: number, peso: number, tipo?: 'treino' | 'descanso'): number {
  if (kcal <= 0) return 0;
  const fica = kcal * FICA, acimaDoPiso = kcal - Math.max(0, tipo ? p[tipo].kcal - (tipo === 'treino' ? p.pisoTreino : p.pisoDescanso) : p.media.kcal - p.piso), maximo = Math.min(DEFICIT_MAXIMO, peso * RITMOS.firme[1] * KCAL_POR_KG / 7);
  const volta = p.medido ? 0 : p.objetivo === 'perder' ? fica - Math.max(0, maximo + p.mudanca) : fica;
  return Math.max(0, Math.ceil(Math.max(volta, Math.min(kcal, acimaDoPiso))));
}

// ---------- "corri 30 min" ----------
const FALA: [RegExp, Atividade][] = [
  [/\b(ergometrica|spinning|bike parada|bicicleta parada)\b/, 'ergometrica'], [/\b(eliptico|transport)\b/, 'eliptico'], [/\b(remo|remei|remada na maquina)\b/, 'remo'], [/\b(escada|simulador de escada)\b/, 'escada'], [/\b(pulei corda|pular corda|corda)\b/, 'corda'],
  [/\b(nadei|natacao|nadar)\b/, 'natacao'], [/\b(pedalei|pedal|bicicleta|bike|ciclismo)\b/, 'bicicleta'], [/\b(caminhei|caminhada|caminhar|andei|passeio a pe)\b/, 'caminhada'], [/\b(corri|corrida|correr|trotei|trote)\b/, 'corrida'], [/\b(cardio|aerobico|hiit|esteira)\b/, 'outro'],
];
export interface FraseCardio { atividade: Atividade; nivel: NivelCardio; minutos: number }
/** Recebe a frase já sem acento e em minúsculas. Sem tempo, devolve 0 minutos se a frase for só sobre o exercício; senão, null. */
export function lerCardio(s: string): FraseCardio | null {
  const atividade = FALA.find(([re]) => re.test(s))?.[1];
  if (!atividade) return null;
  const h = /\b(\d+(?:\.\d+)?|uma|duas) ?(?:horas?|h)(?: ?e? ?(\d{1,2}|meia)\b(?: ?(?:min|minutos?))?)?/.exec(s), m = /\b(\d+) ?(?:min|minutos?|')/.exec(s);
  const horas = h ? ({ uma: 1, duas: 2 }[h[1]] ?? +h[1]) * 60 + (h[2] === 'meia' ? 30 : +(h[2] ?? 0)) : 0, minutos = h ? horas : m ? +m[1] : /\bmeia hora\b/.test(s) ? 30 : 0;
  if (!minutos && !/\b(corri|caminhei|andei|pedalei|nadei|remei|pulei corda|cardio|aerobico)\b/.test(s)) return null;
  if (!minutos && /\b(comi|almocei|jantei|bebi|tomei|lanchei)\b/.test(s)) return null;
  const nivel: NivelCardio = /\b(forte|rapid[oa]|intens[oa]|puxad[oa]|pesad[oa]|tiros?|hiit|spinning)\b/.test(s) ? 'forte' : /\b(leve|devagar|tranquil[oa]|lent[oa]|trote|trotei)\b/.test(s) ? 'leve' : 'moderado';
  return { atividade, nivel: nivelDe(atividade, nivel)[0], minutos: Math.min(600, Math.round(minutos)) };
}
