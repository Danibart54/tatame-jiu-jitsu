// Folha do exame: o roteiro inteiro em uma lista, com a situação de cada técnica. Só lê; não muda nada no estudo.
/** 'dominada' | 'revisao' (já passou no quiz e tem revisão) | 'vista' | 'nova' */
export function situacaoDe(p) {
  if (p?.dominada) return 'dominada';
  if (p?.revisao) return 'revisao';
  return p?.tentativas > 0 ? 'vista' : 'nova';
}
export const SITUACOES = { dominada: 'dominada', revisao: 'em revisão', vista: 'já vista', nova: 'falta ver' };
export const FILTROS = { tudo: 'Tudo', falta: 'Só o que falta', obrigatorias: 'Obrigatórias' };

/** Blocos 1 a 10 na ordem do roteiro. `falta` = tudo que ainda não está dominado. */
export function folhaDoExame(tecnicas, progresso = {}, filtro = 'tudo') {
  const blocos = new Map();
  for (const t of tecnicas) {
    if (t.bloco > 10) continue;
    const situacao = situacaoDe(progresso[t.id]);
    if ((filtro === 'falta' && situacao === 'dominada') || (filtro === 'obrigatorias' && !t.obrigatoria)) continue;
    blocos.set(t.bloco, [...(blocos.get(t.bloco) ?? []), { id: t.id, nome: t.nome, obrigatoria: !!t.obrigatoria, situacao }]);
  }
  return [...blocos].sort(([a], [b]) => a - b).map(([bloco, itens]) => ({ bloco, itens: itens.sort((a, b) => Number(b.obrigatoria) - Number(a.obrigatoria)) }));
}
/** Em texto, para mandar por mensagem. `nomeDe(bloco)` dá o nome. */
export const textoDaFolha = (blocos, nomeDe) => ['Folha do exame', ...blocos.map((b) => `${nomeDe(b.bloco)}\n${b.itens.map((t) => `${t.situacao === 'dominada' ? '[x]' : '[ ]'} ${t.nome}${t.obrigatoria ? ' (obrigatória)' : ''}`).join('\n')}`)].join('\n\n');
