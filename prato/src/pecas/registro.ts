import { useState } from 'react';
import { chaveLocal, contaValida } from '../nucleo/privacidade.ts';
import * as E from '../nucleo/estado.ts';
import { juntar, separar, grupos, type Grupo } from '../regras/registros.ts';
import { useRegistros, refazer } from './loja.ts';
const chave = (g: Grupo) => chaveLocal('prato.' + g + '.v1');
export function antigo(g: Grupo) {
  try {
    return localStorage.getItem(chave(g));
  } catch {
    return null;
  }
}
export const legados = () => grupos.filter((g) => g !== 'relogio' && antigo(g) !== null);
export function migrar() {
  if (!contaValida()) return false;
  try {
    for (const g of legados()) {
      const v = JSON.parse(antigo(g)!);
      if (!E.guardarRegistros(g, v, true)) return false;
      localStorage.removeItem(chave(g));
    }
    refazer();
    return true;
  } catch {
    return false;
  }
}
export function useRegistro<T>(nome: Grupo, inicial: T) {
  useRegistros();
  const [versao, atualizar] = useState(0);
  const local = antigo(nome);
  const sincronizar = nome === 'relogio' ? antigoRelogio() : local === null;
  const valor = () => {
    if (sincronizar) return juntar(nome, E.lista('temporada'), inicial);
    try {
      return juntar(nome, separar(nome, JSON.parse(local ?? 'null')), inicial);
    } catch {
      return inicial;
    }
  };
  function salvar(novo: T) {
    try {
      if (!contaValida()) throw Error();
      if (sincronizar) {
        if (!E.guardarRegistros(nome, novo)) throw Error();
      } else {
        if (JSON.stringify(novo) === JSON.stringify(inicial)) localStorage.removeItem(chave(nome));
        else localStorage.setItem(chave(nome), JSON.stringify(novo));
        atualizar(versao + 1);
      }
      return true;
    } catch {
      alert('Não foi possível salvar. Confira a conta e o espaço disponível.');
      return false;
    }
  }
  return [valor(), salvar, sincronizar] as const;
}
const permissao = chaveLocal('prato.relogio-conta.v1');
function antigoRelogio() {
  try {
    return localStorage.getItem(permissao) === 'sim';
  } catch {
    return false;
  }
}
export function mudarRelogio(ativar: boolean) {
  if (!contaValida()) return false;
  try {
    if (ativar) {
      const local = antigo('relogio');
      if (local && !E.guardarRegistros('relogio', JSON.parse(local), true)) return false;
      localStorage.setItem(permissao, 'sim');
      localStorage.removeItem(chave('relogio'));
    } else localStorage.removeItem(permissao);
    refazer();
    return true;
  } catch {
    return false;
  }
}
