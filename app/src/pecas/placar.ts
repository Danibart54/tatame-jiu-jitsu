export const acoes = {
  Queda: 2,
  Raspagem: 2,
  'Joelho na barriga': 2,
  Passagem: 3,
  Montada: 4,
  Costas: 4,
  Vantagem: 0,
  'Falta grave': 0,
  Finalização: 0,
};
export type Lance = { lado: 0 | 1; acao: keyof typeof acoes };
export function apitar(lances: Lance[]) {
  const atletas = [0, 1].map(() => ({ pontos: 0, vantagens: 0, faltas: 0 }));
  let vencedor: number | null = null;
  for (const { lado, acao } of lances) {
    if (vencedor != null) break;
    const a = atletas[lado],
      outro = atletas[1 - lado];
    if (acao === 'Finalização') vencedor = lado;
    else if (acao === 'Vantagem') a.vantagens++;
    else if (acao === 'Falta grave') {
      a.faltas++;
      if (a.faltas === 2) outro.vantagens++;
      if (a.faltas === 3) outro.pontos += 2;
      if (a.faltas === 4) vencedor = 1 - lado;
    } else a.pontos += acoes[acao];
  }
  const [a, b] = atletas;
  const saldo = a.pontos - b.pontos || a.vantagens - b.vantagens || b.faltas - a.faltas;
  return { atletas, vencedor, lider: vencedor ?? (saldo > 0 ? 0 : saldo < 0 ? 1 : null) };
}
