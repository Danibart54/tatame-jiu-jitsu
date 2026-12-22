// A auditoria verifica a versão da pergunta, o vídeo, a técnica e a assinatura
// do trecho. A proposta nunca grava na base nem usa o título como evidência.
import {auditar} from './auditoria.mjs';
import {perguntaGeral,errosRevisoes} from './evidencia.mjs';

const boa = n => Number.isInteger(n) && n>=85 && n<=100;
function elegivel(v,f) {
  const q=v?.qualidade?.[f.tecnica_id];
  return v?.oficial===true && v.disponivel===true && /^[\w-]{11}$/.test(v.youtube_id) &&
    Number.isSafeInteger(v.duracao_seg) && f.fim_seg<=v.duracao_seg &&
    f.fim_seg-f.inicio_seg<=30 && boa(q?.nota) && boa(q.criterios?.seguranca) &&
    boa(q.criterios?.compatibilidade);
}

// O player usa o primeiro intervalo contendo o instante. Se houver dois,
// a proposta automática não deve escolher qual deles publicar.
function publicado(f,v,analises) {
  const a=analises[f.youtube_id];
  if(!f.aprovada || a?.status!=='aprovado' || !v.revisado ||
    v.revisado!==a.revisado || !Array.isArray(a.trechos)) return false;
  const cobrem=a.trechos.filter(t=>t?.tecnica_id===f.tecnica_id &&
    t.inicio_seg<=f.inicio_seg && f.inicio_seg<t.fim_seg);
  return cobrem.length===1 && ['inicio_seg','fim_seg','evidencia','confianca']
    .every(k=>cobrem[0][k]===f[k]);
}

export function vinculos(tecnicas,lista,analises) {
  const videos=new Map(lista.map(v=>[v.youtube_id,v]));
  const fichas=new Map(tecnicas.map(t=>[t.id,t]));
  const pendentes=[],propostas=new Map();
  const resumo={avaliadas:0,contraditorias:0,pendentes:0,prontas:0};
  for(const item of auditar(tecnicas,lista)) {
    const t=fichas.get(item.tecnica_id),i=item.numero-1,p=t.perguntas[i];
    resumo.avaliadas++;
    const fontes=item.fontes;
    if(fontes.some(f=>f.status==='contraditoria')) resumo.contraditorias++;
    if(!perguntaGeral(p) || p.revisao_professor || p.revisoes_video?.length ||
      !fontes.length || fontes.some(f=>f.status!=='confirmada'||f.confianca!=='alta')) continue;
    const chave=p.id??t.id+'#'+i;
    // Repetições idênticas da auditoria não representam vários trechos.
    const unicas=new Map();
    for(const f of fontes) {
      if(!elegivel(videos.get(f.youtube_id),f)) continue;
      const segs=unicas.get(f.youtube_id)??new Map();
      segs.set(JSON.stringify([f.inicio_seg,f.fim_seg,f.evidencia]),f);
      unicas.set(f.youtube_id,segs);
    }
    const candidatos=[...unicas.values()].filter(m=>m.size===1).map(m=>m.values().next().value);
    if(!candidatos.length || candidatos.length>2) continue;
    const revisoes_quiz={[chave]:candidatos.map(f=>({
      youtube_id:f.youtube_id,timestamp_seg:f.inicio_seg,enunciado:p.enunciado
    }))};
    if(item.status!=='confirmada' ||
      !candidatos.every(f=>publicado(f,videos.get(f.youtube_id),analises)) ||
      errosRevisoes({...t,revisoes_quiz},t.perguntas,analises).length) {
      pendentes.push({tecnica_id:t.id,pergunta_id:chave,enunciado:p.enunciado,
        resposta:item.resposta,candidatos});
      resumo.pendentes++;
      continue;
    }
    const ficha=propostas.get(t.id)??{id:t.id,revisoes_quiz:{}};
    ficha.revisoes_quiz={...ficha.revisoes_quiz,...revisoes_quiz};
    propostas.set(t.id,ficha);
    resumo.prontas++;
  }
  return {resumo,pendentes,propostas:[...propostas.values()]};
}
