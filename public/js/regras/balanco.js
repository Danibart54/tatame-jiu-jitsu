import { somarDias } from '../nucleo/datas.js';
import { finalizacoesSofridas, resumoRolas } from './rolas.js';

export function feitas(t) {
  const placar = (t.placar?.eu ?? []).filter(e => e.resultado === 'finalizacao');
  if (placar.length) return placar;
  return (t.rolas?.detalhes ?? []).flatMap(r => r.eventos ?? []).filter(e => e.tipo === 'finalizacao');
}

export function balanco(treinos) {
  const r = resumoRolas(treinos);
  const soma = campo => r.eficiencia.reduce((n, x) => n + x[campo], 0);
  return {
    treinos: treinos.length, rolas: r.quantidade,
    fiz: treinos.flatMap(feitas).length, sofri: treinos.flatMap(finalizacoesSofridas).length,
    sucessos: soma('sucessos'), tentativas: soma('tentativas'),
  };
}

export function compararMeses(treinos, dia) {
  const inicio = dia.slice(0, 8) + '01';
  const anterior = somarDias(inicio, -1);
  const dias = Math.min(Number(anterior.slice(-2)), Number(dia.slice(-2)));
  const periodo = de => {
    const ate = somarDias(de, dias - 1);
    return { de, ate, ...balanco(treinos.filter(t => t.data >= de && t.data <= ate)) };
  };
  return [periodo(inicio), periodo(anterior.slice(0, 8) + '01')];
}
