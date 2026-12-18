// A simulação encadeia perguntas gerais da base publicada, sem editar o quiz do aluno.
export const estilos = {
  pressao: { nome: 'Pressão', plano: 'Escape do controle lateral e recupere a iniciativa.', inicios: ['S03', 'S05', 'S04'] },
  guardeiro: { nome: 'Guardeiro', plano: 'Abra caminho pelas pernas de quem recompõe a guarda.', inicios: ['P01', 'P02', 'P03'] },
  defensivo: { nome: 'Defensivo', plano: 'Mantenha a montada e adapte o ataque à defesa.', inicios: ['M03', 'M06', 'M01'] },
};
export const niveis = {
  1: { nome: 'Base', total: 3, segundos: 40 },
  2: { nome: 'Ritmo', total: 4, segundos: 25 },
  3: { nome: 'Desafio', total: 5, segundos: 15 },
};

export function nivelSugerido(historico, estilo) {
  return historico.reduce((n, s) => s.estilo === estilo && s.acertos / s.total >= 0.75 && niveis[s.nivel]
    ? Math.max(n, Math.min(3, Number(s.nivel) + 1)) : n, 1);
}

export function roteiro(porId, inicio, nivel) {
  const passos = [];
  let t = porId.get(inicio);
  while (passos.length < niveis[nivel].total) {
    if (!t || passos.some(p => p.t.id === t.id)) return [];
    const buscar = tipo => t.perguntas?.find(q => q.tipo === tipo && !q.youtube_id &&
      q.alternativas?.length === 4 && q.alternativas[q.correta] && q.explicacoes?.length === 4);
    const avancar = buscar('continuacao'), recuperar = buscar('situacao');
    if (!avancar || !recuperar) return [];
    passos.push({ t, avancar, recuperar });
    t = porId.get(t.continuacao);
  }
  return passos;
}

// Falha interrompe a sequência e abre um desafio contextual da mesma técnica.
// A rodada seguinte retoma a trajetória demonstrada após a correção.
export function decisao(passos, jogadas) {
  if (jogadas.length >= passos.length) return null;
  const anterior = jogadas.at(-1);
  const recuperar = anterior && !anterior.acertou && !anterior.recuperacao;
  const indice = anterior ? anterior.indice + (recuperar ? 0 : 1) : 0;
  // A recuperação já ocupou uma decisão, voltar à técnica seguinte.
  const { t, avancar, recuperar: contexto } = passos[indice];
  return { t, indice, recuperacao: !!recuperar, pergunta: recuperar ? contexto : avancar };
}

export function avaliar(atual, escolha) {
  const { pergunta: q } = atual;
  const esgotou = escolha === null;
  return { ...atual, escolha, acertou: escolha === q.correta,
    consequencia: esgotou ? 'O tempo terminou antes da escolha.' : q.explicacoes[escolha],
    ajuste: escolha === q.correta ? '' : q.explicacoes[q.correta] };
}
