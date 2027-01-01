// Conferência das obrigatórias dominadas: 45 dias depois da última prova e uma vez perto do exame.
// Tudo sai de `ultima`. Não grava em `revisao`: ali a técnica dominada ficaria vencida para sempre.
import { DESCANSO } from './descanso.js';
import { diferencaDias, somarDias } from '../nucleo/datas.js';

export const INTERVALO = 45;
export const POR_DIA = 2;
// Perto do exame: começa 21 dias antes e para 11 antes, para quem errar ainda ter tempo de refazer. Nunca antes dos 30 dias de descanso.
export const JANELA = { abre: 21, fecha: 11 };

const data = (d) => (typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && somarDias(d, 0) === d ? d : null);

/** A técnica dominada precisa de prova hoje? `exame` é a data marcada ou null. */
export function devida(p, hoje, exame = null) {
  if (p?.dominada !== true) return false;
  const ultima = data(p.ultima) ?? data(p.dominadaEm);
  if (ultima && diferencaDias(ultima, hoje) < DESCANSO) return false;
  if (exame) {
    const faltam = diferencaDias(hoje, exame);
    if (faltam < JANELA.fecha) return false;
    if (faltam <= JANELA.abre && (!ultima || ultima < somarDias(exame, -JANELA.abre))) return true;
  }
  return !ultima || diferencaDias(ultima, hoje) >= INTERVALO;
}

/** Até duas por dia, a mais antiga primeiro. Obrigatória já feita hoje ocupa vaga, para o dia não crescer. */
export function conferencias(estado, tecnicas, hoje, exame = null) {
  const p = (t) => estado.progresso?.[t.id] ?? {};
  const obrigatorias = tecnicas.filter((t) => t.obrigatoria);
  const vagas = Math.max(0, POR_DIA - obrigatorias.filter((t) => p(t).ultima === hoje).length);
  return obrigatorias.filter((t) => devida(p(t), hoje, exame))
    .sort((a, b) => (p(a).ultima ?? '').localeCompare(p(b).ultima ?? '')).slice(0, vagas);
}
