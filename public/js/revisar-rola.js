// Dados temporários de uma sessão. O relatório nunca inclui o vídeo nem o nome do arquivo.
export const tipos = {
  perda: 'Perda de posição',
  oportunidade: 'Oportunidade',
  postura: 'Postura',
  revisao: 'Rever com o professor',
};

export function lerMomentos(dados, duracao, tecnicas) {
  if (dados?.versao !== 1 || !Number.isFinite(dados.duracao_seg) || dados.duracao_seg <= 0 ||
      !Number.isFinite(duracao) || duracao <= 0 || Math.abs(dados.duracao_seg - duracao) > 1 ||
      !Array.isArray(dados.momentos) || dados.momentos.length > 100) {
    throw Error('Confira a versão e a duração do relatório.');
  }
  return dados.momentos.map(({ inicio_seg, fim_seg, tipo, observacao, tecnica_id, alternativa }) => {
    if (!Number.isFinite(inicio_seg) || !Number.isFinite(fim_seg) || inicio_seg < 0 ||
        fim_seg <= inicio_seg || inicio_seg >= duracao || fim_seg > dados.duracao_seg ||
        !Object.hasOwn(tipos, tipo) || typeof tipo !== 'string' ||
        typeof observacao !== 'string' || !observacao.trim() || observacao.length > 1000 ||
        (tecnica_id != null && !tecnicas.has(tecnica_id)) ||
        (alternativa != null && (typeof alternativa !== 'string' || alternativa.length > 1000))) {
      throw Error('Momento inválido.');
    }
    const m = { inicio_seg, fim_seg: Math.min(duracao, fim_seg), tipo, observacao };
    if (tecnica_id) m.tecnica_id = tecnica_id;
    if (alternativa) m.alternativa = alternativa;
    return m;
  });
}

export function marcar(segundo, duracao, tipo, nota, id) {
  return {
    inicio_seg: Math.max(0, segundo - 3), fim_seg: Math.min(duracao, segundo + 3),
    tipo, observacao: nota.trim() || tipos[tipo], ...(id ? { tecnica_id: id } : {}),
  };
}

// Diferença média entre imagens reduzidas. Luz e câmera também afetam a medida.
export function diferenca(a, b) {
  let soma = 0;
  for (let i = 0; i < a.length; i += 4) {
    soma += Math.abs(a[i] - b[i]) + Math.abs(a[i+1] - b[i+1]) + Math.abs(a[i+2] - b[i+2]);
  }
  return soma / (a.length * 0.75);
}

export function destaques(amostras, duracao) {
  const lista = [];
  for (const { segundo, valor } of [...amostras].sort((a, b) => b.valor - a.valor)) {
    if (valor < 10 || lista.some((x) => Math.abs(x - segundo) < 6)) continue;
    lista.push(segundo);
    if (lista.length === 5) break;
  }
  return lista.map((s) => marcar(s, duracao, 'revisao', 'Mudança visual. O que mudou na posição?'));
}
