// O que várias telas precisam: metas de um dia, tipo do dia e a ponte com o Tatame.
import * as E from './estado.js';
import { hoje, inicioSemana, diferencaDias } from '../../../js/nucleo/datas.js';
import { montarPlano } from '../regras/plano.js';
import { serieGordura } from '../regras/corpo.js';
import { diasDeTreino } from '../regras/cardapio.js';

// Prato e Tatame moram no mesmo site: o treino registrado lá é só lido daqui, nunca mudado.
let treinos = null;
export function treinosDoTatame() {
  if (treinos) return treinos;
  try { treinos = new Set((JSON.parse(localStorage.getItem('tatame.progresso.v1') ?? 'null')?.treinos ?? []).map((t) => t?.data).filter(Boolean)); } catch { treinos = new Set(); }
  return treinos;
}
export const esquecerTreinos = () => { treinos = null; };
export const diaDaSemana = (data) => diferencaDias(inicioSemana(data), data);

/** treino ou descanso: o que você marcou, depois o Tatame, depois o rodízio do plano. */
export function tipoDoDia(data) {
  const e = E.obter(), marcado = e.dias[data]?.tipo;
  if (marcado) return { tipo: marcado, origem: 'voce' };
  if (treinosDoTatame().has(data)) return { tipo: 'treino', origem: 'tatame' };
  return { tipo: diasDeTreino(e.perfil.treinosSemana).includes(diaDaSemana(data)) ? 'treino' : 'descanso', origem: 'plano' };
}
export function planoAtual(data = hoje()) {
  const e = E.obter(), peso = E.ultima('peso')?.peso ?? 0, serie = serieGordura(E.medidas(), e.perfil)[0];
  return montarPlano(e.perfil, { peso, gordura: serie?.pontos.at(-1).valor ?? null, data });
}
export function metasDoDia(data) {
  const p = planoAtual();
  return !p || p.impedido ? null : { ...p[tipoDoDia(data).tipo], fibra: p.fibra, agua: p.agua[tipoDoDia(data).tipo] };
}
