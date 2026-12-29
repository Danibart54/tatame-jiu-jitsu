import * as E from '@tatame/nucleo/estado.js';
import { useSyncExternalStore } from 'react';

/** O estado do app é um objeto só, em public/js/nucleo/estado.js. Aqui fica o aviso de que ele mudou. */
let versao = 0;
const ouvintes = new Set<() => void>();
export const avisarMudanca = () => { versao += 1; ouvintes.forEach((f) => f()); };
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

/** A tela que chama isto se refaz a cada registro novo, aqui ou em outro aparelho. */
export function useEstado() {
  useSyncExternalStore(assinar, () => versao);
  return E.obter();
}
export const useVersao = () => useSyncExternalStore(assinar, () => versao);
