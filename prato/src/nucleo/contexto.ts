// O que várias telas precisam: metas de um dia, tipo do dia e a ponte com o Tatame.
import * as E from './estado.ts';
import type { Dia, Metas, TipoDia } from '../tipos.ts';
import { hoje, inicioSemana, diferencaDias } from '../../../public/js/nucleo/datas.js';
import { montarPlano } from '../regras/plano.ts';
import { serieGordura } from '../regras/corpo.ts';
import { diasDeTreino } from '../regras/cardapio.ts';
import { devolver } from '../regras/cardio.ts';

// Prato e Tatame moram no mesmo site: o treino registrado lá é só lido daqui, nunca mudado.
let treinos: Set<Dia> | null = null;
export function treinosDoTatame(): Set<Dia> {
  if (treinos) return treinos;
  try {
    const dono = localStorage.getItem('tatame.conta');
    if (dono && dono !== localStorage.getItem('prato.conta')) return new Set();
    treinos = new Set((JSON.parse(localStorage.getItem('tatame.progresso.v1') ?? 'null')?.treinos ?? []).map((t: { data?: Dia } | null) => t?.data).filter(Boolean)); } catch { treinos = new Set(); }
  return treinos;
}
export const esquecerTreinos = () => { treinos = null; };
export const diaDaSemana = (data: Dia): number => diferencaDias(inicioSemana(data), data);

/** treino ou descanso: o que você marcou, depois o Tatame, depois o rodízio do plano. */
export function tipoDoDia(data: Dia): { tipo: TipoDia; origem: 'voce' | 'tatame' | 'plano' } {
  const salva = metaSalva(data);
  if (salva) return {tipo:salva.tipo, origem:'voce'};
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
export type MetasDoDia = Metas & { fibra: number; agua: number; cardio: number };
/** O cardio do dia: minutos, gasto e quanto dele voltou para a meta de comida. */
export function cardioDoDia(data: Dia) {
  const l = E.cardiosDoDia(data), kcal = l.reduce((s, c) => s + c.kcal, 0), p = planoAtual();
  return { minutos: l.reduce((s, c) => s + c.minutos, 0), kcal, volta: metaSalva(data)?.cardio ?? (p && !p.impedido ? devolver(p, kcal, E.ultima('peso')?.peso ?? 0, tipoDoDia(data).tipo) : 0) };
}
export function metasDoDia(data: Dia): MetasDoDia | null {
  const salva = metaSalva(data);
  if (salva) return salva;
  const p = planoAtual();
  if (!p || p.impedido) return null;
  // O que volta do cardio entra como carboidrato, que é o que o exercício mais gasta; proteína e gordura do plano ficam iguais.
  const tipo = tipoDoDia(data).tipo, m = p[tipo], { volta, minutos } = cardioDoDia(data);
  return { ...m, kcal: m.kcal + volta, c: m.c + Math.round(volta / 4), fibra: p.fibra, agua: p.agua[tipo] + Math.round(minutos / 10) * 100, cardio: volta };
}

export function metaSalva(data: Dia) {
  const m = E.obter().metas[data];
  return data < hoje() && m && !m.excluido ? m : null;
}
export function registrarMeta() {
  const data = hoje(), atual = E.obter().metas[data], plano = planoAtual();
  if (!plano || plano.impedido) {
    if (atual && !atual.excluido) E.excluir('metas', data);
    return;
  }
  const alvo = { ...metasDoDia(data)!, gasto:plano.gasto, tipo:tipoDoDia(data).tipo, peso:E.ultima('peso')?.peso ?? 0, objetivo:plano.objetivo };
  if (!atual || atual.excluido || Object.entries(alvo).some(([k,v]) => atual[k as keyof typeof alvo] !== v))
    E.guardar('metas', alvo, data);
}
