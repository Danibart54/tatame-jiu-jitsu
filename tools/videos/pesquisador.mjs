import {pisoTecnico} from './qualidade.mjs';
// Agente 15. Só sugere fontes novas. O resultado da busca não é evidência técnica.
import {chave, consultarVideos, requisitar} from './apis.mjs';

const idVideo = id => typeof id === 'string' && /^[\w-]{11}$/.test(id);
const idCanal = id => typeof id === 'string' && /^UC[\w-]{22}$/.test(id);

function problema(v, id) {
  if (v.status === 'indisponivel') return 'Vídeo indisponível';
  if (v.status === 'rejeitado') return 'Rejeitado na revisão humana';
  const q = v.qualidade?.[id] ?? v.complemento?.qualidade?.[id];
  const nota = q?.nota;
  if (Number.isFinite(nota) && nota < 70) return 'Qualidade abaixo de 70';
  if (!v.analiseVencida && pisoTecnico(q)<70) return 'Segurança ou compatibilidade abaixo de 70';
  // Um candidato ainda não verificado e metadados expirados não indicam remoção.
  const analisado = v.modelo || ['analisado', 'aprovado', 'revisao'].includes(v.status);
  const temTrecho = [v.trechos, v.complemento?.trechos].some(lista => lista?.some(t => t.tecnica_id === id));
  if (analisado && !temTrecho)
    return 'Sem trecho identificado para a técnica';
}

export function alvos(lista) {
  const pendencias = new Map();
  for (const v of lista) {
    if (v.oficial === false) continue; // Nunca procurar substitutos de substitutos.
    for (const {id, nome} of v.tecnicas) {
      const motivo = problema(v, id);
      if (motivo) pendencias.set(v.youtube_id + ':' + id, {
        youtube_id: v.youtube_id, tecnica_id: id, nome, motivo
      });
    }
  }
  return [...pendencias.values()];
}

function canaisDeReferencia(lista) {
  const configurados = (process.env.YOUTUBE_CANAIS_CONFIAVEIS ?? '').split(',').map(s => s.trim());
  const canais = new Set(configurados.filter(idCanal));
  for (const v of lista) {
    if (v.status === 'aprovado' && idCanal(v.canal_id)) canais.add(v.canal_id);
  }
  return canais;
}

export async function pesquisar(alvo, lista, verificar=consultarVideos) {
  const guia = alvo?.guia === true && /^[A-Z]{2}\d{2}$/.test(alvo.tecnica_id);
  if ((!guia && !idVideo(alvo?.youtube_id)) || typeof alvo.nome !== 'string' || !alvo.nome.trim() || alvo.nome.length > 200)
    throw Error('Informe o vídeo original e o nome da técnica.');
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.search = new URLSearchParams({
    key: chave('YOUTUBE_API_KEY'), part: 'snippet', type: 'video',
    q: (alvo.portugues ? 'jiu jitsu aula em português ' : guia && alvo.segunda ? 'BJJ technique ' : 'jiu jitsu aula ') + alvo.nome.trim(), videoEmbeddable: 'true',
    relevanceLanguage: 'pt', regionCode: 'BR', order: 'relevance', maxResults: '20',
    fields: 'items(id(videoId),snippet(liveBroadcastContent))'
  });
  const dados = await requisitar('YouTube', url, 30000);
  if (!Array.isArray(dados?.items)) throw Error('Resposta de pesquisa inválida do YouTube.');
  const conhecidos = new Set([alvo.youtube_id, ...lista.map(v => v.youtube_id)]);
  const ids = new Set();
  for (const item of dados.items) {
    const id = item?.id?.videoId;
    if (!idVideo(id) || conhecidos.has(id) || ['live','upcoming'].includes(item.snippet?.liveBroadcastContent)) continue;
    ids.add(id);
  }
  // Confere vídeo, canal e incorporação no videos.list. Nunca usa o nome exibido
  // pelo canal como prova de identidade. Empates mantêm a relevância do YouTube.
  const canais = canaisDeReferencia(lista);
  const videos = await verificar([...ids]);
  return videos.filter(v => v.disponivel && (!alvo.portugues || /^pt(-|$)/i.test(v.idioma))).map(v => {
    const confiavel = canais.has(v.canal_id);
    const prioridade = (confiavel ? 4 : 0) + (/^pt(-|$)/i.test(v.idioma) ? (guia ? 6 : 2) : 0)
      + (v.duracao_seg >= 30 && v.duracao_seg <= 600 ? 1 : 0);
    return {...v, canal: v.canal ?? '', canal_id: v.canal_id ?? '', confiavel, prioridade,
      url_fonte: 'https://www.youtube.com/watch?v=' + v.youtube_id};
  }).sort((a,b) => b.prioridade - a.prioridade).slice(0,3);
}
