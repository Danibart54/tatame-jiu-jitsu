// Passou no quiz: a técnica está feita, e o quiz dela descansa 30 dias (pedido do dono, 01/01/2027).
// Tudo o que oferece quiz por conta própria pergunta aqui. Abrir a ficha e refazer por vontade própria continua livre.
import { diferencaDias, somarDias } from '../nucleo/datas.js';

/** Dias sem oferecer o quiz depois de passar. */
export const DESCANSO = 30;
/** revisao.etapa: 1 = refazer (errou ou nunca passou), 2 = passou e volta uma vez depois do descanso. */
export const REFAZER = 1, CONFIRMAR = 2;

/** Já passou no quiz alguma vez? É o que conta como feito em Estudar e no exame. */
export const feita = (p) => !!p && (p.aprovacoes > 0 || p.dominada === true);

/** Passou na última vez e ainda não fez 30 dias? */
export function descansa(p, data) {
  if (!p?.ultima || !(p.dominada === true || p.revisao?.etapa >= CONFIRMAR)) return false;
  const dias = diferencaDias(p.ultima, data);
  return dias >= 0 && dias < DESCANSO;
}

/**
 * Quem passou na última vez descansa 30 dias. Traz para a regra de 01/01/2027 o que foi agendado em 1, 3 e 7 dias,
 * aqui ou em um aparelho com versão antiga. Repetir não muda nada, então os aparelhos não brigam.
 */
export function comDescanso(progresso, analises) {
  const ultima = new Map();
  for (const a of Array.isArray(analises) ? analises : []) {
    const b = ultima.get(a.tecnicaId);
    if (!b || a.data > b.data || (a.data === b.data && (a.ts ?? 0) >= (b.ts ?? 0))) ultima.set(a.tecnicaId, a);
  }
  const r = {};
  for (const [id, p] of Object.entries(progresso ?? {})) {
    const a = ultima.get(id), passou = a && a.data === p.ultima ? a.aprovada === true : p.revisao?.etapa >= CONFIRMAR;
    if (p.dominada || !p.revisao || !passou || !/^\d{4}-\d\d-\d\d$/.test(p.ultima ?? '')) { r[id] = p; continue; }
    const volta = somarDias(p.ultima, DESCANSO);
    r[id] = p.revisao.etapa === CONFIRMAR && p.revisao.proxima === volta ? p : { ...p, revisao: { etapa: CONFIRMAR, proxima: volta } };
  }
  return r;
}
