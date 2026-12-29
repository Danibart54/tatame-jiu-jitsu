import { lerRota } from '@tatame/nucleo/rotas.js';
import { useSyncExternalStore } from 'react';

/** Quem pergunta ao Professor leva a pergunta junto, sem colocá-la no endereço. */
let recado = '';
export const pegarRecado = () => { const r = recado; recado = ''; return r; };

let vez = 0;
const ouvintes = new Set<() => void>();
export const refazerTela = () => { vez += 1; guardarEndereco(); ouvintes.forEach((f) => f()); };

export type IrPara = (destino: string, pergunta?: string) => void;
export const irPara: IrPara = (destino, pergunta = '') => {
  recado = destino === '#/professor' && typeof pergunta === 'string' ? pergunta : '';
  if (destino === 'voltar') history.back();
  else if (location.hash === destino) refazerTela();
  else location.hash = destino;
};

let atual = '';
const foto = () => atual;
export const guardarEndereco = () => { atual = `${vez}|${location.hash}`; };
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const avisarRota = () => ouvintes.forEach((f) => f());

/** `chave` muda a cada troca de tela, inclusive quando o endereço é o mesmo. */
export function useRota() {
  const chave = useSyncExternalStore(assinar, foto);
  return { chave, ...lerRota(chave.slice(chave.indexOf('|') + 1)) } as { chave: string; rota: string; param?: string; ancora: string };
}
