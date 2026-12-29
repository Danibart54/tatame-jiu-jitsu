// Laboratório de posições: quais perguntas servem de cenário e o que responder a cada escolha.

export const MODOS_LAB = { situacao: 'Leia a situação', erro: 'Identifique o erro', continuacao: 'Escolha a continuação' };

// A prática é independente do quiz avaliado. Uma pergunta sobre um vídeo exigiria o trecho aberto.
export function cenariosLaboratorio(t) {
  const aptas = (t.perguntas ?? []).filter(q =>
    !q.revisao_professor && q.youtube_id == null && q.timestamp_seg == null &&
    q.enunciado?.trim() && Number.isInteger(q.correta) && q.correta >= 0 && q.correta < 4 &&
    [q.alternativas, q.explicacoes].every(a => Array.isArray(a) && a.length === 4 && a.every(x => x?.trim())));
  // Intercalar as categorias antes de repetir outra situação da mesma ficha.
  const grupos = Object.keys(MODOS_LAB).map(tipo => aptas.filter(q => q.tipo === tipo &&
    (tipo !== 'continuacao' || (t.continuacao && t.sugestoesJogo?.includes(t.continuacao)))));
  const lista = [];
  while (grupos.some(g => g.length)) for (const g of grupos) if (g.length) lista.push(g.shift());
  return lista;
}

export function retornoLaboratorio(q, escolha) {
  if (!Number.isInteger(escolha) || escolha < 0 || escolha > 3) throw Error('Escolha inválida');
  return {
    acertou: escolha === q.correta,
    motivo: q.explicacoes[escolha],
    resposta: q.alternativas[q.correta],
    ajuste: escolha === q.correta ? '' : q.explicacoes[q.correta],
  };
}
