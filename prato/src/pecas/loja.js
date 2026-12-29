// Liga o que mora fora do React (registros, conta, folha e avisos) às telas.
import { useSyncExternalStore } from 'react';
import * as E from '../nucleo/estado.js';
import * as N from '../nucleo/nuvem.js';

/** Uma loja mínima: valor atual, troca e aviso. */
export function loja(inicial) {
  let valor = inicial;
  const ouvintes = new Set();
  return { ler: () => valor, mudar: (v) => { valor = typeof v === 'function' ? v(valor) : v; ouvintes.forEach((f) => f()); }, ouvir: (f) => { ouvintes.add(f); return () => ouvintes.delete(f); } };
}
export const usar = (l) => useSyncExternalStore(l.ouvir, l.ler);

// Os registros mudam no lugar; o número da versão é o que faz a tela se refazer.
const versao = loja(0);
export const refazer = () => versao.mudar((v) => v + 1);
E.aoMudar(refazer);
N.aoMudarSituacao(refazer);
export const useRegistros = () => usar(versao);

// ---------- avisos ----------
export const avisos = loja([]);
let n = 0;
export function toast(texto, acao) {
  const id = ++n;
  avisos.mudar((l) => [...l.slice(-2), { id, texto, acao }]);
  setTimeout(() => tirarAviso(id), acao ? 7000 : 4000);
}
export const tirarAviso = (id) => avisos.mudar((l) => l.filter((a) => a.id !== id));

// ---------- folha (a janela que sobe de baixo) ----------
export const folha = loja(null);
let k = 0;
export function abrirFolha(titulo, conteudo, aoFechar) {
  const antes = folha.ler();
  folha.mudar({ id: ++k, titulo, conteudo, aoFechar });
  antes?.aoFechar?.();
}
export function fecharFolha() { const f = folha.ler(); folha.mudar(null); f?.aoFechar?.(); }
