// O que várias telas precisam: metas de um dia, tipo do dia e a ponte com o Tatame.
import * as E from './estado.ts';
import type { Dia, Metas, TipoDia } from '../tipos.ts';
import { hoje, inicioSemana, diferencaDias } from '../../../public/js/nucleo/datas.js';
import { montarPlano } from '../regras/plano.ts';
import { serieGordura } from '../regras/corpo.ts';
import { diasDeTreino } from '../regras/cardapio.ts';

// Prato e Tatame moram no mesmo site: o treino registrado lá é só lido daqui, nunca mudado.
let treinos: Set<Dia> | null = null;
export function treinosDoTatame(): Set<Dia> {
  if (treinos) return treinos;
  try { treinos = new Set((JSON.parse(localStorage.getItem('tatame.progresso.v1') ?? 'null')?.treinos ?? []).map((t: { data?: Dia } | null) => t?.data).filter(Boolean)); } catch { treinos = new Set(); }
  return treinos;
}
export const esquecerTreinos = () => { treinos = null; };
export const diaDaSemana = (data: Dia): number => diferencaDias(inicioSemana(data), data);

/** treino ou descanso: o que você marcou, depois o Tatame, depois o rodízio do plano. */
export function tipoDoDia(data: Dia): { tipo: TipoDia; origem: 'voce' | 'tatame' | 'plano' } {
  const e = E.obter(), d = e.dias[data], marcado = d && !d.excluido ? d.tipo : '';
  if (marcado) return { tipo: marcado, origem: 'voce' };
  if (treinosDoTatame().has(data)) return { tipo: 'treino', origem: 'tatame' };
  return { tipo: diasDeTreino(e.perfil.treinosSemana).includes(diaDaSemana(data)) ? 'treino' : 'descanso', origem: 'plano' };
}
/** A última gordura medida, de qualquer método, ou null. Sem medida, vale a estimativa da pessoa. */
const serieAtual = () => serieGordura(E.medidas(), E.obter().perfil)[0];
export const gorduraAtual = () => serieAtual()?.pontos.at(-1)?.valor ?? null;
export function planoAtual(data = hoje()) {
  return montarPlano(E.obter().perfil, { peso: E.ultima('peso')?.peso ?? 0, gordura: gorduraAtual(), estimativa: serieAtual()?.metodo === 'estimativa', data });
}
export type MetasDoDia = Metas & { fibra: number; agua: number };
export function metasDoDia(data: Dia): MetasDoDia | null {
  const p = planoAtual();
  return !p || p.impedido ? null : { ...p[tipoDoDia(data).tipo], fibra: p.fibra, agua: p.agua[tipoDoDia(data).tipo] };
}
