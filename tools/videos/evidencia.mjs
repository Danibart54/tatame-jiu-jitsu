// O gerador e a revisão de rascunhos leem apenas a curadoria versionada.
import { createHash } from 'node:crypto';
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

// A auditoria acompanha a pergunta de autoria, nunca o recorte derivado dela.
const hashQuiz = valor => createHash('sha256').update(JSON.stringify(valor)).digest('hex');
export function versaoPergunta(id, {revisoes_video, ...p}) {
  return hashQuiz([id,p]);
}
export function assinaturaRecorte(video,t) {
  return hashQuiz([video.revisado,t.tecnica_id,t.inicio_seg,t.fim_seg,t.evidencia,t.confianca]);
}

export function lerQuizAutomatico() {
  try {
    return JSON.parse(readFileSync(new URL('../../data/videos/quiz-automatico.json',import.meta.url),'utf8'));
  } catch(e) {
    if(e.code==='ENOENT') return {};
    throw e;
  }
}

// Uma questão de reconhecimento é uma variante da pergunta geral. Usa só
// textos de autoria. Não importa justificativas, respostas ou títulos externos.
export function momentoQuiz(t,p,r) {
  if(!['prerequisito','detalhe','situacao'].includes(p.tipo) || !p.id ||
      !Number.isInteger(p.correta) || p.correta<0 || p.correta>3 ||
      ![p.alternativas,p.explicacoes].every(a=>Array.isArray(a) && a.length===4 &&
        a.every(x=>typeof x==='string' && x.trim()) && new Set(a).size===4)) return null;
  const segundo=r.timestamp_seg;
  const tempo=Math.floor(segundo/60)+':'+String(segundo%60).padStart(2,'0');
  const numero=t.videos.findIndex(v=>v.youtube_id===r.youtube_id)+1;
  const enunciado='Observe o vídeo '+numero+' em '+tempo+'. '+p.enunciado;
  const id=t.id+'-V'+hashQuiz([p.id,r.youtube_id,r.recorte,r.versao]).slice(0,16);
  return {id,tipo:'momento_video',origem_quiz:p.id,enunciado,alternativas:[...p.alternativas],
    correta:p.correta,explicacoes:[...p.explicacoes],explicacao:p.explicacoes[p.correta],
    youtube_id:r.youtube_id,timestamp_seg:segundo};
}

// Gerador: ignore vínculos vencidos quando uma fonte ou pergunta for editada.
// Nunca aceite texto, notas ou alternativas vindos do arquivo automático.
export function aplicarQuizAutomatico(t,perguntas,analises,quizAuto) {
  const itens=quizAuto?.[t.id];
  if(!Array.isArray(itens)) return;
  const usados = new Set(perguntas.map(p=>p.youtube_id).filter(Boolean));
  const novas=[];
  for(const p of perguntas) {
    if(!p.id || !perguntaGeral(p) || p.revisoes_video?.length || p.revisao_professor) continue;
    const refs=[];
    for(const item of itens) {
      if(item?.pergunta_id!==p.id || item.versao!==versaoPergunta(t.id,p) ||
        !t.videos.some(v=>v.youtube_id===item.youtube_id) || refs.some(r=>r.youtube_id===item.youtube_id)) continue;
      const a=analises[item.youtube_id];
      const trecho=aprovado(item,t.id,analises);
      if(!trecho || trecho.confianca!=='alta' || trecho.inicio_seg!==item.timestamp_seg ||
          item.recorte!==assinaturaRecorte(a,trecho) ||
          a.trechos.some(x=>x!==trecho && x.tecnica_id===t.id &&
            x.inicio_seg<trecho.fim_seg && trecho.inicio_seg<x.fim_seg)) continue;
      const ref={tecnica_id:t.id,youtube_id:item.youtube_id,inicio_seg:trecho.inicio_seg,fim_seg:trecho.fim_seg};
      refs.push(ref);
      if(item.momento!==true || usados.has(item.youtube_id) || novas.some(q=>q.origem_quiz===p.id)) continue;
      const q=momentoQuiz(t,p,item);
      if(!q || [...perguntas,...novas].some(outra=>outra.enunciado===q.enunciado || outra.id===q.id)) continue;
      novas.push({...q,revisoes_video:[ref]});
      usados.add(item.youtube_id);
    }
    if(refs.length) p.revisoes_video=refs;
  }
  perguntas.push(...novas);
}

/** Perguntas fora do app: reprovadas na versão atual, sem deixar a técnica com menos de 5 gerais. */
export function suspensas(id, perguntas, registro, mantidas = new Set()) {
  let sobra = perguntas.filter(perguntaGeral).length;
  return new Set(perguntas.filter((p) => {
    const r = registro[p.id];
    if (!r || r.estado === 'confere' || mantidas.has(p.id) || r.versao !== versaoPergunta(id, p) || sobra <= 5) return false;
    sobra--;
    return true;
  }).map((p) => p.id));
}
