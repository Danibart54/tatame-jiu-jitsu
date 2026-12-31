import { useState } from 'react';
import { chaveLocal, contaValida } from '../nucleo/privacidade.ts';
export function useRegistro<T>(nome: string, inicial: T) {
  const chave = chaveLocal('prato.' + nome + '.v1');
  const [valor, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(chave) ?? 'null') ?? inicial;
    } catch {
      return inicial;
    }
  });
  function salvar(novo: T) {
    try {
      if (!contaValida()) throw Error();
      if (JSON.stringify(novo) === JSON.stringify(inicial)) localStorage.removeItem(chave);
      else localStorage.setItem(chave, JSON.stringify(novo));
      set(novo);
      return true;
    } catch {
      alert('Não foi possível salvar neste aparelho. Confira a conta e o espaço disponível.');
      return false;
    }
  }
  return [valor, salvar] as const;
}
