// Assista e sinta: ver o trecho, ver se imaginando, repetir só na cabeça e conferir.
export const RITMO = 0.5;
export const FASES = ['ver', 'sentir', 'escuro', 'conferir'];

/** Repetições por fase: duas; mais no trecho muito curto (até 4) e uma só no que passa de 40 segundos de tela. */
export function repeticoes({ ini, fim }, fase) {
  if (fase === 'escuro') return 0;
  if (fase === 'conferir') return 1;
  const tela = (fim - ini) / RITMO;
  return tela >= 40 ? 1 : Math.min(4, Math.max(2, Math.ceil(12 / tela)));
}

/** O passo para prestar atenção na próxima rodada: o primeiro que faltou; se nenhum faltou, o seguinte. */
export function proximoPasso(total, vistos, atual) {
  for (let i = 0; i < total; i++) if (!vistos.has(i)) return i;
  return total ? (atual + 1) % total : 0;
}

export function textoDaNota(passos, vistos) {
  const falta = passos.filter((_, i) => !vistos.has(i));
  return falta.length ? `Na cabeça ainda me escapa: ${falta.map((p) => `“${p}”`).join(', ')}.` : 'Na cabeça, consegui repetir todos os passos.';
}
