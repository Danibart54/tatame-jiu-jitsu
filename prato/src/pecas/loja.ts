// Liga o que mora fora do React (registros, conta, folha e avisos) às telas.
import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import * as E from '../nucleo/estado.ts';
import * as N from '../nucleo/nuvem.ts';

/** Uma loja mínima: valor atual, troca e aviso. */
export interface Loja<T> { ler: () => T; mudar: (v: T | ((antes: T) => T)) => void; ouvir: (f: () => void) => () => void }
export function loja<T>(inicial: T): Loja<T> {
  let valor = inicial;
  const ouvintes = new Set<() => void>();
  return { ler: () => valor, mudar: (v) => { valor = typeof v === 'function' ? (v as (antes: T) => T)(valor) : v; ouvintes.forEach((f) => f()); }, ouvir: (f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; } };
}
export const usar = <T,>(l: Loja<T>) => useSyncExternalStore(l.ouvir, l.ler);

// Os registros mudam no lugar; o número da versão é o que faz a tela se refazer.
const versao = loja(0);
export const refazer = () => versao.mudar((v) => v + 1);
E.aoMudar(refazer);
N.aoMudarSituacao(refazer);
export const useRegistros = () => usar(versao);

// ---------- avisos ----------
interface Acao { texto: string; fazer: () => void }
export const avisos = loja<{ id: number; texto: string; acao?: Acao }[]>([]);
let n = 0;
export function toast(texto: string, acao?: Acao) {
  const id = ++n;
  avisos.mudar((l) => [...l.slice(-2), { id, texto, acao }]);
  setTimeout(() => tirarAviso(id), acao ? 7000 : 4000);
}
export const tirarAviso = (id: number) => avisos.mudar((l) => l.filter((a) => a.id !== id));

// ---------- folha (a janela que sobe de baixo) ----------
interface FolhaAberta { id: number; titulo: string; conteudo: ReactNode; aoFechar?: () => void }
export const folha = loja<FolhaAberta | null>(null);
let k = 0;
export function abrirFolha(titulo: string, conteudo: ReactNode, aoFechar?: () => void) {
  const antes = folha.ler();
  folha.mudar({ id: ++k, titulo, conteudo, aoFechar });
  antes?.aoFechar?.();
}
export function fecharFolha() { const f = folha.ler(); folha.mudar(null); f?.aoFechar?.(); }
