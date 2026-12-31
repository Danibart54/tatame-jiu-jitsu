// A semana de treino: em que dias, a que horas e o que comer em volta. Funções puras, usadas pelo Prato e pela Jornada.
import type { Dia, Perfil, RefeicaoId } from '../tipos.ts';
import { diferencaDias, inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';

export const NOME_DIA = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
type Agenda = Pick<Perfil, 'treinosSemana' | 'minutosTreino'> & Partial<Pick<Perfil, 'diasTreino' | 'horaTreino' | 'horasDia'>>;

/** Sem os dias marcados, o app espalha os treinos pela semana. */
export function diasDeTreino(n: number): number[] {
  const por: Record<number, number[]> = { 0: [], 1: [2], 2: [1, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
  return por[Math.min(6, Math.round(n))].concat(n >= 7 ? [6] : []);
}
/** Os dias de treino da semana, de 0 (segunda) a 6 (domingo): os que a pessoa marcou ou, sem isso, os espalhados. */
export const diasDaSemana = (a: Agenda) => (a.diasTreino?.length ? a.diasTreino : diasDeTreino(a.treinosSemana));

/** A hora da aula naquele dia (0 = segunda): a do dia ou, sem ela, a comum. */
export const horaDoDia = (a: Agenda, dia: number) => a.horasDia?.[dia] || a.horaTreino || '';
/** "às 19h" ou "às 19h (sábado, 10h)". */
export function horasEmTexto(a: Agenda): string {
  const outros = diasDaSemana(a).filter((d) => a.horasDia?.[d] && a.horasDia[d] !== a.horaTreino).map((d) => `${NOME_DIA[d]}, ${horaCurta(a.horasDia![d])}`);
  return a.horaTreino ? `às ${horaCurta(a.horaTreino)}${outros.length ? ` (${outros.join('; ')})` : ''}` : outros.join('; ');
}
/** Os dias em que a pessoa costuma treinar, pelos registros: ao menos metade das últimas seis semanas. */
export function diasDeCostume(datas: Iterable<Dia>, hoje: Dia): number[] {
  const inicio = somarDias(inicioSemana(hoje), -42), conta = Array(7).fill(0) as number[];
  for (const d of new Set(datas)) if (d >= inicio && d < inicioSemana(hoje)) conta[diferencaDias(inicioSemana(d), d)]++;
  return conta.flatMap((n, i) => (n >= 3 ? [i] : []));
}

// A que horas cada refeição costuma acontecer. Só serve para saber qual vem antes e qual vem depois do treino.
export const HORA: Record<RefeicaoId, number> = { cafe: 7.5, lanche1: 10, almoco: 12.5, lanche2: 16, jantar: 20, ceia: 22 };
const emHoras = (h: string) => +h.slice(0, 2) + +h.slice(3) / 60;
export interface EmVolta { antes: RefeicaoId | null; depois: RefeicaoId | null; /** Mais de 5 horas entre a última refeição e o treino. */ longe: boolean }
/** Qual refeição do cardápio fica antes do treino e qual fica depois. */
export function emVolta(hora: string, refeicoes: RefeicaoId[]): EmVolta | null {
  if (!hora) return null;
  const h = emHoras(hora), ultima = refeicoes.filter((r) => HORA[r] <= h - 1).at(-1) ?? null, longe = !!ultima && h - HORA[ultima] > 5;
  return { antes: longe ? null : ultima, depois: refeicoes.find((r) => HORA[r] > h - 1) ?? null, longe };
}
export const horaCurta = (h: string) => `${+h.slice(0, 2)}h${h.slice(3) === '00' ? '' : h.slice(3)}`;
/** "segunda, quarta e sexta" */
export const listaDeDias = (l: number[]) => l.map((i) => NOME_DIA[i]).join(', ').replace(/, ([^,]*)$/, ' e $1');
