// O que várias telas precisam: metas de um dia, tipo do dia e a ponte com o Tatame.
import * as E from './estado.ts';
import type { Dia, DiaSemana, Metas, RefeicaoCardapio, TipoDia } from '../tipos.ts';
import { hoje, inicioSemana, diferencaDias } from '../../../public/js/nucleo/datas.js';
import { montarPlano } from '../regras/plano.ts';
import { serieGordura } from '../regras/corpo.ts';
import { diasDaSemana, horaDoDia } from '../regras/agenda.ts';
import { definirMinhas, minhasRefeicoes, montarSemana, redistribuir } from '../regras/cardapio.ts';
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
  return { tipo: diasDaSemana(e.perfil).includes(diaDaSemana(data)) ? 'treino' : 'descanso', origem: 'plano' };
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

/** As refeições da pessoa ficam no estado; o cardápio é regra pura e as recebe por aqui. */
export const atualizarMinhas = () => definirMinhas(E.lista('prontas'), E.lista('alimentos'));
/** A semana do cardápio. Hoje entra como está sendo, com a meta e o tipo de dia que a tela Hoje mostra. */
export function semanaDoCardapio(): DiaSemana[] {
  atualizarMinhas();
  const p = planoAtual(), e = E.obter(), h = hoje();
  return p && !p.impedido ? montarSemana(p, e.perfil, e.cardapio.trocas, { dia: diaDaSemana(h), treino: tipoDoDia(h).tipo === 'treino', metas: metasDoDia(h)! }) : [];
}
let pronto = { chave: '', valor: null as DoDia | null };
export interface DoDia { refeicoes: RefeicaoCardapio[]; /** Quanto o dia fica abaixo (ou acima, negativo) da meta se a pessoa seguir o que falta. */ diferenca: number }
/** O que falta comer hoje, em refeições inteiras. Antes do primeiro registro é o dia todo; depois, o resto se reparte. */
export function cardapioDeHoje(): DoDia | null {
  const h = hoje(), metas = metasDoDia(h);
  if (!metas) return null;
  const e = E.obter(), dia = diaDaSemana(h), itens = E.comidasDoDia(h), hora = tipoDoDia(h).tipo === 'treino' ? horaDoDia(e.perfil, dia) : '';
  atualizarMinhas();
  const chave = JSON.stringify([minhasRefeicoes(), h, metas, e.perfil, e.cardapio.trocas, hora, itens.map((i) => [i.refeicao, i.kcal, i.p, i.g])]);
  if (pronto.chave === chave) return pronto.valor;
  let valor: DoDia;
  if (itens.length) valor = redistribuir(metas, itens, dia, e.perfil, e.cardapio.trocas, hora);
  else { const d = semanaDoCardapio()[dia]; valor = { refeicoes: d.refeicoes, diferenca: d.falta.kcal }; }
  pronto = { chave, valor };
  return valor;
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
