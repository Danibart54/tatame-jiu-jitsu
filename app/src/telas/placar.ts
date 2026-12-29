import { tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';

export const RESULTADOS: Record<string, { eu: string; sofri: string }> = E.RESULTADOS_ROLA as any;
/** Resumo curto: "começou por baixo · 3 a 1". */
export function resumoPlacar(p: any) {
  if (!p) return '';
  return [p.inicio && `começou ${(E.INICIOS_ROLA as any)[p.inicio]}`, (p.eu.length || p.sofri.length) && `${p.eu.length} a ${p.sofri.length}`].filter(Boolean).join(' · ');
}
/** "Raspei 2 (Raspagem de gancho), Finalizei 1" de um lado do placar. */
export function ladoPlacar(lista: any[], lado: 'eu' | 'sofri') {
  const grupos = new Map<string, { n: number; tecs: string[] }>();
  for (const x of lista) {
    const g = grupos.get(x.resultado) ?? { n: 0, tecs: [] };
    g.n++;
    const t = x.tecnicaId && tecnica(x.tecnicaId);
    if (t) g.tecs.push(t.nome + (x.posicao ? ` · ${x.posicao}` : '')); else if (x.posicao) g.tecs.push(x.posicao);
    grupos.set(x.resultado, g);
  }
  return [...grupos].map(([r, g]) => `${RESULTADOS[r][lado]} ${g.n}${g.tecs.length ? ` (${[...new Set(g.tecs)].join(', ')})` : ''}`).join(', ');
}
