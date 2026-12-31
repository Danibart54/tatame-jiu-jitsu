// "E se?": o plano com outras escolhas, sem mexer em nada. Usa a mesma conta do Prato, com as mesmas travas.
import { gastoCardio, devolver } from '../../../prato/src/regras/cardio.ts';
import { FICA } from '../../../prato/src/regras/corpo.ts';
import { KCAL_POR_KG, montarPlano } from '../../../prato/src/regras/plano.ts';
import type { Dia, Perfil, Ritmo } from '../../../prato/src/tipos.ts';

export interface Escolhas { treinosSemana: number; minutosTreino: number; ritmo: Ritmo; metaCardio: number }
export interface Cenario { kcal: number; treino: number; descanso: number; proteina: number; porSemana: number; semanas: number | null; avisos: string[] }
const CAMINHADA = 3.8, SESSAO = 45; // caminhada normal, em sessões de 45 minutos
export const escolhasDe = (p: Perfil): Escolhas => ({ treinosSemana: p.treinosSemana, minutosTreino: p.minutosTreino, ritmo: p.ritmo, metaCardio: p.metaCardio });

export function simularPlano(perfil: Perfil, corpo: { peso: number; gordura: number | null; estimativa?: boolean; data: Dia }, e: Escolhas): Cenario | null {
  // Com outro número de treinos, os dias marcados não valem: a conta usa o número.
  const p = montarPlano({ ...perfil, ...e, diasTreino: e.treinosSemana === perfil.treinosSemana ? perfil.diasTreino : [] }, corpo);
  if (!p || p.impedido) return null;
  const sessoes = e.metaCardio ? Math.ceil(e.metaCardio / SESSAO) : 0, cada = sessoes ? gastoCardio(corpo.peso, e.metaCardio / sessoes, CAMINHADA) : 0;
  // Do cardio, parte volta como comida e parte o corpo compensa. Só o resto muda o peso.
  const some = p.objetivo === 'perder' ? Math.max(0, cada * FICA - devolver(p, cada, corpo.peso)) * sessoes : 0, porSemana = p.porSemana - some / KCAL_POR_KG, falta = perfil.metaPeso ? perfil.metaPeso - corpo.peso : 0;
  return { kcal: p.media.kcal, treino: p.treino.kcal, descanso: p.descanso.kcal, proteina: p.media.p, porSemana, avisos: p.avisos, semanas: falta && Math.abs(porSemana) >= 0.05 && Math.sign(falta) === Math.sign(porSemana) ? Math.ceil(Math.abs(falta / porSemana)) : null };
}

/** Cenários de sensibilidade, sem extrapolar além do objetivo na direção do plano. */
export function horizontes(peso:number,ritmo:number,meta:number){
  if(!Number.isFinite(peso)||peso<=0||!Number.isFinite(ritmo))return [];
  return [30,60,90].map(dias=>{
    const projetar=(fracao:number)=>{
      const delta=ritmo*fracao*dias/7;
      return meta>0 && (meta-peso)*ritmo>=0 && Math.abs(delta)>=Math.abs(meta-peso)?meta:peso+delta;
    };
    return {dias,metade:projetar(0.5),previsto:projetar(1)};
  });
}
