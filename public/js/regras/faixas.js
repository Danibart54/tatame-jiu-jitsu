import { deChave, hoje, paraChave } from '../nucleo/datas.js';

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

/** Marcos do aluno, do mais novo para o mais antigo: primeiro treino, técnicas dominadas e conquistas. */
export function jornada(estado, tecnicas, conquistas, limite = hoje()) {
  const eventos = [];
  const valida = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d <= limite && paraChave(deChave(d)) === d;
  function primeiro(datas, nome) {
    const data = datas.filter(valida).sort()[0];
    if (data) eventos.push({ data, nome });
  }
  const arquivo = Object.values(estado.analisesArquivadas?.anos ?? {});
  primeiro([...arquivo.flatMap(a => Object.keys(a.dias ?? {})),
    ...(estado.analises ?? []).map(a => a.data)], 'Primeira análise registrada');
  primeiro((estado.treinos ?? []).map(t => t.data), 'Primeiro treino registrado');
  for (const t of tecnicas) {
    const p = estado.progresso?.[t.id];
    if (p?.dominada && valida(p.dominadaEm)) eventos.push({ data: p.dominadaEm, nome: t.nome, id: t.id });
  }
  for (const c of conquistas) {
    const data = estado.conquistas?.[c.id];
    if (valida(data)) eventos.push({ data, nome: c.nome });
  }
  return eventos.sort((a, b) => b.data.localeCompare(a.data));
}
