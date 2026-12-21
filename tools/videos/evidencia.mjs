// O gerador e a revisão de rascunhos leem apenas a curadoria versionada.
import { readFileSync } from 'node:fs';

export function lerAnalises() {
  return JSON.parse(readFileSync(new URL('../../data/videos/analises.json', import.meta.url), 'utf8'));
}

export function perguntaGeral(p) {
  return !['video', 'momento_video'].includes(p.tipo) && !('youtube_id' in p) && !('timestamp_seg' in p);
}

// O início pertence ao trecho, o fim já pode ser o começo da próxima demonstração.
function aprovado(ref, tecnicaId, analises) {
  const video = analises[ref.youtube_id];
  if (video?.status !== 'aprovado' || !Array.isArray(video.trechos) ||
      !Number.isSafeInteger(ref.timestamp_seg)) return null;
  return video.trechos.find(t =>
    t?.tecnica_id === tecnicaId && typeof t.evidencia === 'string' && t.evidencia.trim() &&
    Number.isSafeInteger(t.inicio_seg) && Number.isSafeInteger(t.fim_seg) &&
    t.inicio_seg >= 0 && t.fim_seg - t.inicio_seg <= 30 &&
    t.inicio_seg <= ref.timestamp_seg && ref.timestamp_seg < t.fim_seg);
}

export function erroEvidencia(p, tecnicaId, analises) {
  if (perguntaGeral(p)) return null;
  const { youtube_id, timestamp_seg: tempo } = p;
  if (!youtube_id) return 'timestamp_seg exige youtube_id e perguntas de vídeo exigem ambos os campos';
  if (!Number.isSafeInteger(tempo) || tempo < 0) return 'timestamp_seg inválido ou ausente (use segundos inteiros não negativos)';
  if (!aprovado(p, tecnicaId, analises)) return `sem trecho aprovado com evidência para ${tecnicaId} em ${youtube_id} aos ${tempo}s`;
  return null;
}

// Uma demonstração opcional para rever uma resposta não transforma a questão
// em uma pergunta dependente do vídeo. A chave é a mesma do histórico do aluno.
const chave = (t,p,i) => p.id ?? `${t.id}#${i}`;

export function errosRevisoes(t, perguntas, analises) {
  if (!('revisoes_quiz' in t)) return [];
  const mapa = t.revisoes_quiz;
  if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return [t.id + ': revisoes_quiz inválido'];
  const erros = [];
  for (const [id, refs] of Object.entries(mapa)) {
    const onde = t.id + ': revisão de ' + id;
    const achadas = perguntas.filter((p,i) => chave(t,p,i) === id);
    if (achadas.length !== 1 || !perguntaGeral(achadas[0])) {
      erros.push(onde + ': use a chave de uma única pergunta geral');
      continue;
    }
    if (!Array.isArray(refs) || !refs.length || refs.length > 2) {
      erros.push(onde + ': use uma ou duas referências');
      continue;
    }
    const p = achadas[0];
    const vistos = new Set();
    for (const ref of refs) {
      if (!ref?.youtube_id || !t.videos.some(v => v.youtube_id === ref.youtube_id)) {
        erros.push(onde + ': vídeo fora da ficha');
        continue;
      }
      // Para IDs posicionais, conferir o texto evita apontar para outra questão após uma reordenação.
      if ((!p.id || ref.enunciado != null) && ref.enunciado !== p.enunciado)
        erros.push(onde + ': confirme o enunciado da pergunta');
      if (vistos.has(ref.youtube_id)) erros.push(onde + ': vídeo repetido');
      vistos.add(ref.youtube_id);
      const erro = erroEvidencia(ref, t.id, analises);
      if (erro) erros.push(onde + ': ' + erro);
    }
  }
  return erros;
}

// A saída pública leva apenas o recorte. Não exportar a evidência nem as notas da curadoria.
export function revisoesVideo(p, t, analises, i) {
  const refs = perguntaGeral(p) ? t.revisoes_quiz?.[chave(t,p,i)] : [p];
  if (!Array.isArray(refs)) return [];
  return refs.flatMap(ref => {
    if (!ref?.youtube_id || !t.videos.some(v => v.youtube_id === ref.youtube_id)) return [];
    const trecho = aprovado(ref, t.id, analises);
    if (!trecho) return [];
    return [{tecnica_id:t.id, youtube_id:ref.youtube_id, inicio_seg:ref.timestamp_seg, fim_seg:trecho.fim_seg}];
  });
}
