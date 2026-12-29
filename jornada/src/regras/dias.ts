// O dia visto dos dois lados. Função pura: recebe o que cada app guardou e devolve uma linha por dia.
import { diferencaDias, inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import type { ComId, Comida, Dia, Medida, Nutrientes, Perfil, Pesagem, Ponto } from '../../../prato/src/tipos.ts';
import { serieGordura, serieMagra, tendencia } from '../../../prato/src/regras/corpo.ts';
import type { Corpo, SemanaSerie, Treino } from '../tatame.ts';

export interface DiaJunto extends Corpo { data: Dia; minutos: number; treinos: number; analises: number; tatame: boolean; prato: boolean; comeu: Nutrientes | null; agua: number }
export interface Fontes { treinos: Treino[]; analises: (d: Dia) => number; contou: (d: Dia) => boolean; corpo: (d: Dia) => Corpo; comidas: ComId<Comida>[]; agua: (d: Dia) => number; repouso: number }

const vazio = (): Nutrientes => ({ kcal: 0, p: 0, c: 0, g: 0, fibra: 0 });
/**
 * Um lado conta quando você cuidou dele, não quando acertou a conta:
 * o Tatame, pela regra dele (treino registrado ou meta de estudo); o Prato, quando o dia foi anotado por inteiro
 * (mais da metade do que o corpo gasta parado). Comer fora da meta não quebra a trança.
 */
export function juntarDias(f: Fontes, inicio: Dia, fim: Dia): DiaJunto[] {
  const comeu = new Map<Dia, Nutrientes>();
  for (const x of f.comidas) if (x.data >= inicio && x.data <= fim) { const s = comeu.get(x.data) ?? vazio(); for (const k of ['kcal', 'p', 'c', 'g', 'fibra'] as const) s[k] += x[k]; comeu.set(x.data, s); }
  return Array.from({ length: diferencaDias(inicio, fim) + 1 }, (_, i) => {
    const data = somarDias(inicio, i), t = f.treinos.filter((x) => x.data === data), c = comeu.get(data) ?? null, { sono, energia, dor } = f.corpo(data);
    return { data, treinos: t.length, minutos: t.reduce((s, x) => s + (Number(x.duracaoMin) || 0), 0), analises: f.analises(data), tatame: f.contou(data), prato: !!c && c.kcal > f.repouso / 2, comeu: c, agua: f.agua(data), sono, energia, dor };
  });
}
export const trancados = (l: DiaJunto[]) => l.filter((d) => d.tatame && d.prato).length;

/** Pesos dos dois apps, um por dia. No mesmo dia vale o do Prato, que pergunta melhor. */
export function juntarPesos(prato: Medida[], tatame: { data: Dia; kg: number }[]): Pesagem[] {
  const m = new Map<Dia, number>(tatame.filter((p) => p.kg >= 30 && p.kg <= 300).map((p) => [p.data, p.kg]));
  for (const x of prato) if (x.peso) m.set(x.data, x.peso);
  return [...m].map(([data, peso]) => ({ data, peso })).sort((a, b) => (a.data < b.data ? -1 : 1));
}

export interface SemanaJunta { seg: Dia; treinos: number; horas: number; dominadas: number; anotados: number; proteina: number | null; peso: number | null; gordura: number | null; magra: number | null }
/** Uma linha por semana, do Tatame, do Prato e do corpo, com o mesmo eixo. Semana sem medida fica vazia: nada é inventado. */
export function juntarSemanas(tatame: SemanaSerie[], dias: DiaJunto[], pesos: Pesagem[], medidas: Medida[], perfil: Pick<Perfil, 'sexo' | 'altura'>): SemanaJunta[] {
  const media = tendencia(pesos), gordura = serieGordura(medidas, perfil)[0]?.pontos ?? [], magra = serieMagra(gordura, pesos);
  return tatame.map((t) => {
    const na = (d: Dia) => inicioSemana(d) === t.seg, ds = dias.filter((d) => na(d.data) && d.prato), ultimo = (l: Ponto[]) => l.filter((x) => na(x.data)).at(-1)?.valor ?? null;
    return { seg: t.seg, treinos: t.treinos, horas: t.horas, dominadas: t.dominadas, anotados: ds.length, proteina: ds.length >= 2 ? Math.round(ds.reduce((s, d) => s + (d.comeu?.p ?? 0), 0) / ds.length) : null, peso: media.filter((x) => na(x.data)).at(-1)?.media ?? null, gordura: ultimo(gordura), magra: ultimo(magra) };
  });
}
