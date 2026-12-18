// O gerador e a revisão de rascunhos leem apenas a curadoria versionada.
import { readFileSync } from 'node:fs';

export function lerAnalises() {
  return JSON.parse(readFileSync(new URL('../../data/videos/analises.json', import.meta.url), 'utf8'));
}

export function perguntaGeral(p) {
  return !['video', 'momento_video'].includes(p.tipo) && !('youtube_id' in p) && !('timestamp_seg' in p);
}

// O início pertence ao trecho, o fim já pode ser o começo da próxima demonstração.
export function erroEvidencia(p, tecnicaId, analises) {
  if (perguntaGeral(p)) return null;
  const { youtube_id, timestamp_seg: tempo } = p;
  if (!youtube_id) return 'timestamp_seg exige youtube_id e perguntas de vídeo exigem ambos os campos';
  if (!Number.isSafeInteger(tempo) || tempo < 0) return 'timestamp_seg inválido ou ausente (use segundos inteiros não negativos)';
  const video = analises[youtube_id];
  if (video?.status !== 'aprovado' || !Array.isArray(video.trechos) || !video.trechos.some(t =>
    t?.tecnica_id === tecnicaId && typeof t.evidencia === 'string' && t.evidencia.trim() &&
    Number.isSafeInteger(t.inicio_seg) && Number.isSafeInteger(t.fim_seg) &&
    t.inicio_seg >= 0 && t.fim_seg - t.inicio_seg <= 30 && t.inicio_seg <= tempo && tempo < t.fim_seg
  )) return `sem trecho aprovado com evidência para ${tecnicaId} em ${youtube_id} aos ${tempo}s`;
  return null;
}
