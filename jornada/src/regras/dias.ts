// O dia visto dos dois lados. Função pura: recebe o que cada app guardou e devolve uma linha por dia.
import { diferencaDias, inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import type { ComId, Comida, Dia, Medida, Metas, Nutrientes, Perfil, Pesagem, Ponto } from '../../../prato/src/tipos.ts';
import { serieGordura, serieMagra, tendencia } from '../../../prato/src/regras/corpo.ts';
import type { Corpo, SemanaSerie, Treino } from '../tatame.ts';

export type Alvo = Metas & {agua:number; gasto?:number};
export interface DiaJunto extends Corpo { valido:boolean; alvo?:Alvo; fortes:number; data: Dia; minutos: number; treinos: number; analises: number; tatame: boolean; prato: boolean; comeu: Nutrientes | null; agua: number }
export interface Fontes { meta?:(d:Dia)=>Alvo|undefined; treinos: Treino[]; analises: (d: Dia) => number; contou: (d: Dia) => boolean; corpo: (d: Dia) => Corpo; comidas: ComId<Comida>[]; agua: (d: Dia) => number; repouso: number }

const vazio = (): Nutrientes => ({ kcal: 0, p: 0, c: 0, g: 0, fibra: 0 });
/**
 * Um lado conta quando você cuidou dele, não quando acertou a conta:
 * o Tatame, pela regra dele (treino registrado ou meta de estudo). O Prato usa um limiar de atividade
 * (mais da metade do que o corpo gasta parado). Comer fora da meta não quebra a trança.
 */
export function juntarDias(f: Fontes, inicio: Dia, fim: Dia): DiaJunto[] {
  const refeicoes = new Map<Dia,Set<string>>();
  const comeu = new Map<Dia, Nutrientes>();
  for (const x of f.comidas) if (x.data >= inicio && x.data <= fim) { const s = comeu.get(x.data) ?? vazio(); for (const k of ['kcal', 'p', 'c', 'g', 'fibra'] as const) s[k] += x[k]; comeu.set(x.data, s);
    if (x.kcal>0) {
      const tipos=refeicoes.get(x.data) ?? new Set<string>();
      tipos.add(x.refeicao);
      refeicoes.set(x.data,tipos);
    } }
  return Array.from({ length: diferencaDias(inicio, fim) + 1 }, (_, i) => {
    const data = somarDias(inicio, i), t = f.treinos.filter((x) => x.data === data), c = comeu.get(data) ?? null, { sono, energia, dor } = f.corpo(data);
    const alvo=f.meta?.(data);
    const valido=!!c && (refeicoes.get(data)?.size ?? 0)>=2 && c.kcal>(alvo ? alvo.kcal*0.5 : f.repouso/2);
    return { data, valido, alvo, fortes:t.filter(x=>x.intensidade==='forte').length, treinos: t.length, minutos: t.reduce((s, x) => s + (Number(x.duracaoMin) || 0), 0), analises: f.analises(data), tatame: f.contou(data), prato: !!c && c.kcal > f.repouso / 2, comeu: c, agua: f.agua(data), sono, energia, dor:t.some(x=>x.dor==='sim')?2:dor };
  });
}
export const trancados = (l: DiaJunto[]) => l.filter((d) => d.tatame && d.prato).length;

/** Pesos dos dois apps, um por dia. No mesmo dia vale o do Prato, que pergunta melhor. */
export function juntarPesos(prato: Medida[], tatame: { data: Dia; kg: number }[]): Pesagem[] {
  const m = new Map<Dia, number>(tatame.filter((p) => p.kg >= 30 && p.kg <= 300).map((p) => [p.data, p.kg]));
  for (const x of prato) if (x.peso) m.set(x.data, x.peso);
  return [...m].map(([data, peso]) => ({ data, peso })).sort((a, b) => (a.data < b.data ? -1 : 1));
}

export function mediaDe<T>(lista:T[],ler:(v:T)=>number|undefined,min=1) {
  const valores=lista.map(ler).filter((v):v is number=>Number.isFinite(v));
  return valores.length>=min ? valores.reduce((s,x)=>s+x,0)/valores.length : null;
}
export interface SemanaJunta {
  acerto:number|null; kcal:number|null; carbo:number|null; gorduraDieta:number|null; agua:number|null;
  alvo:number|null; gasto:number|null; adesao:number|null; tendencia:number|null;
  cintura:number|null; quadril:number|null; pescoco:number|null; seg: Dia; treinos: number; horas: number; dominadas: number; anotados: number; proteina: number | null; peso: number | null; gordura: number | null; magra: number | null }
/** Uma linha por semana, do Tatame, do Prato e do corpo, com o mesmo eixo. Semana sem medida fica vazia: nada é inventado. */
export function juntarSemanas(tatame: SemanaSerie[], dias: DiaJunto[], pesos: Pesagem[], medidas: Medida[], perfil: Pick<Perfil, 'sexo' | 'altura'>): SemanaJunta[] {
  const media = tendencia(pesos), gordura = serieGordura(medidas, perfil)[0]?.pontos ?? [], magra = serieMagra(gordura, pesos);
  return tatame.map((t) => {
    const na = (d: Dia) => inicioSemana(d) === t.seg;
    const todos=dias.filter(d=>na(d.data)), ds=todos.filter(d=>d.valido);
    const ultimo=(l:Ponto[])=>l.filter(x=>na(x.data)).at(-1)?.valor ?? null;
    const medida=(k:'cintura'|'quadril'|'pescoco')=>medidas.filter(m=>na(m.data)&&m[k]).at(-1)?.[k] ?? null;
    return {
      seg:t.seg, treinos:t.treinos, horas:t.horas, dominadas:t.dominadas, anotados:ds.length,
      acerto:t.acerto==null?null:100*t.acerto,
      proteina:mediaDe(ds,d=>d.comeu?.p,2), kcal:mediaDe(ds,d=>d.comeu?.kcal,2),
      carbo:mediaDe(ds,d=>d.comeu?.c,2), gorduraDieta:mediaDe(ds,d=>d.comeu?.g,2),
      agua:mediaDe(todos,d=>d.agua || undefined), gasto:mediaDe(todos,d=>d.alvo?.gasto),
      alvo:ds.every(d=>d.alvo) ? mediaDe(ds,d=>d.alvo?.kcal,2) : null,
      adesao:mediaDe(ds,d=>d.alvo?.p && d.comeu ? (d.comeu.p>=d.alvo.p?100:0):undefined,2),
      peso:mediaDe(pesos.filter(x=>na(x.data)),x=>x.peso),
      tendencia:media.filter(x=>na(x.data)).at(-1)?.media ?? null,
      gordura:ultimo(gordura),magra:ultimo(magra),cintura:medida('cintura'),quadril:medida('quadril'),pescoco:medida('pescoco')
    };
  });
}
