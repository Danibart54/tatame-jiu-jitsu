// Metas absolutas: ampliar a biblioteca não muda os graus já atingidos.
// Em cada linha, a entrada na faixa e os quatro graus de estudo.
export const FAIXAS_ESTUDO = [
  { cor: 'branca', metas: [0, 1, 2, 3, 4] },
  { cor: 'azul', metas: [5, 8, 11, 14, 17] },
  { cor: 'roxa', metas: [20, 26, 32, 38, 44] },
  { cor: 'marrom', metas: [50, 60, 70, 80, 90] },
  { cor: 'preta', metas: [100, 125, 150, 175, 200] },
];

export function marcosDominio(estado, tecnicas) {
  const atual = tecnicas.filter(t => estado.progresso?.[t.id]?.dominada === true).length;
  return FAIXAS_ESTUDO.flatMap(({ cor, metas }) => metas.map((meta, grau) => ({
    id: 'dominio-' + meta, grupo: 'dominio', cor, grau, meta, atual,
    nome: grau ? `${grau}º grau de estudo na faixa ${cor}` : `Faixa ${cor} de estudo`,
    descricao: meta === 1 ? 'Dominou sua primeira técnica.' : `Dominou ${meta} técnicas.`,
    teste: () => atual >= meta,
  }))).filter(m => m.meta > 0);
}

export function faixaAtual(estado, tecnicas) {
  const marcos = marcosDominio(estado, tecnicas);
  const atual = marcos[0].atual;
  // Uma revisão pode reabrir uma técnica. Isso só afeta a meta seguinte.
  const ultima = marcos.filter(m => m.teste() || estado.conquistas?.[m.id]).at(-1);
  const seguinte = marcos.find(m => m.meta > (ultima?.meta ?? 0));
  return { cor: ultima?.cor ?? 'branca', grau: ultima?.grau ?? 0, atual, seguinte, marcos };
}
