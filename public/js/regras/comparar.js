// Só usa o catálogo publicado. Uma marca pessoal delimita o intervalo,
// mas nunca transforma uma questão geral em evidência do vídeo.
export function outrosVideos(videos, atual, falhou) {
  const vistos = new Set([videos[atual]?.youtube_id]);
  return videos.filter(({ youtube_id: id }) => {
    if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id) || vistos.has(id) || falhou(id)) return false;
    vistos.add(id);
    return true;
  });
}

export function intervaloRecente(segundo, trecho) {
  if (!Number.isFinite(segundo) || segundo <= 0) return null;
  const inicio = trecho?.inicio_seg ?? 0;
  const fim = Math.min(trecho?.fim_seg ?? Infinity, Math.floor(segundo) + 1);
  if (segundo <= inicio || segundo > (trecho?.fim_seg ?? Infinity) || fim <= inicio) return null;
  return { inicio: Math.max(inicio, fim - 30), fim };
}

export function selecionarPratica(t, video, intervalo) {
  const banco = (t.perguntas ?? []).filter(p => !p.revisao_professor);
  const id = video?.youtube_id;
  if (intervalo && id && !video.custom && t.videos?.some(v => v.youtube_id === id)) {
    const perguntas = banco.filter(p => p.youtube_id === id && Number.isInteger(p.timestamp_seg)
      && p.timestamp_seg >= intervalo.inicio && p.timestamp_seg < intervalo.fim);
    if (perguntas.length) return { especifica: true, perguntas };
  }
  const perguntas = banco.filter(p => p.youtube_id == null && p.timestamp_seg == null
    && !['video', 'momento_video'].includes(p.tipo));
  return { especifica: false, perguntas };
}

// Preferência de estudo, nunca prova de correspondência ao trecho.
const temas = {
  Entrada: ['objetivo', 'prerequisito'],
  Controle: ['principio', 'detalhe'],
  Ajuste: ['detalhe', 'erro'],
  Execução: ['erro', 'principio'],
  Transição: ['continuacao', 'comparacao'],
  Defesa: ['situacao', 'erro'],
};

export function priorizarEtapa(perguntas, etapa) {
  const tipos = temas[etapa];
  if (!Array.isArray(tipos)) return perguntas;
  return [...perguntas].sort((a, b) => Number(tipos.includes(b.tipo)) - Number(tipos.includes(a.tipo)));
}
