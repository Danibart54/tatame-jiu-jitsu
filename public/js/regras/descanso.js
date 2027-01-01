// Passou no quiz: a técnica está feita, e o quiz dela descansa 30 dias (pedido do dono, 01/01/2027).
// Tudo o que oferece quiz por conta própria pergunta aqui. Abrir a ficha e refazer por vontade própria continua livre.
import { diferencaDias } from '../nucleo/datas.js';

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
