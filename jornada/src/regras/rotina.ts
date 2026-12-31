import type { DiaJunto } from './dias.ts';
import { MINIMO } from './ligacoes.ts';

// Uma linha por dia. Um segundo treino no mesmo dia não duplica a alimentação.
export function compararRotina(dias: DiaJunto[]) {
  const completos = dias.filter(d => d.valido && d.comeu &&
    [d.comeu.kcal, d.comeu.p].every(x => Number.isFinite(x) && x >= 0));
  function resumir(treino: boolean) {
    const grupo = completos.filter(d => (d.treinos > 0) === treino);
    const total = grupo.length;
    const media = (campo: 'p' | 'kcal') => total
      ? Math.round(grupo.reduce((s,d) => s + d.comeu![campo], 0) / total) : null;
    return { total, kcal: media('kcal'), proteina: media('p'),
      estudo: grupo.filter(d => d.analises > 0).length, faltam: Math.max(0, MINIMO - total) };
  }
  const com = resumir(true), sem = resumir(false);
  return { com, sem, suficiente: !com.faltam && !sem.faltam,
    semDiario: dias.filter(d => d.treinos > 0 && !completos.includes(d)).length };
}
