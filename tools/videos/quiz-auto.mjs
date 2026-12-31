// Da fila privada saem somente referências assinadas por conteúdo. Enunciado,
// alternativas e explicações continuam vindo das perguntas da ficha.
import { vinculos } from './vinculos.mjs';
import { assinaturaRecorte,versaoPergunta,momentoQuiz } from './evidencia.mjs';
import { auditarPedagogia } from './pedagogia.mjs';

export function combinar(v,analises) {
  const a=analises[v.youtube_id];
  // A aprovação automática existe no arquivo exportado e não sobrescreve
  // a decisão do painel. A auditoria deve continuar vendo conflitos privados.
  if(a?.origem!=='automatica' || a.status!=='aprovado' || v.revisado || !v.avaliadoEm ||
    a.revisado!==v.avaliadoEm || !['analisado','revisao'].includes(v.status) ||
    v.avisos?.length || v.complemento?.avisos?.length) return v;
  return {...v,status:'aprovado',revisado:v.avaliadoEm,
    trechos:[...v.trechos,...(v.complemento?.trechos??[])]};
}

export function gerarQuizAutomatico(tecnicas,lista,analises) {
  const fichas=tecnicas.map(t=>({...t,perguntas:t.perguntas
    .filter(p=>!p.origem_quiz)
    .map(({revisoes_video,...p})=>p)}));
  const porId=new Map(fichas.map(t=>[t.id,t]));
  const videos=lista.map(v=>combinar(v,analises));
  const {propostas}=vinculos(fichas,videos,analises);
  const resultado={};
  for(const {id,revisoes_quiz} of propostas) {
    const t=porId.get(id);
    const itens=[];
    const usados=new Set(t.perguntas.map(q=>q.youtube_id).filter(Boolean));
    for(const [pergunta_id,refs] of Object.entries(revisoes_quiz)) {
      const p=t.perguntas.find(x=>x.id===pergunta_id);
      if(!p) continue;
      for(const {youtube_id,timestamp_seg} of refs) {
        const a=analises[youtube_id];
        const trecho=a.trechos.find(x=>x.tecnica_id===id && x.inicio_seg===timestamp_seg);
        if(!trecho || a.trechos.some(x=>x!==trecho && x.tecnica_id===id &&
            x.inicio_seg<trecho.fim_seg && trecho.inicio_seg<x.fim_seg)) continue;
        const item={pergunta_id,youtube_id,timestamp_seg,versao:versaoPergunta(id,p),recorte:assinaturaRecorte(a,trecho)};
        const q=momentoQuiz(t,p,item);
        if(q && !usados.has(youtube_id) && !itens.some(x=>x.momento&&x.pergunta_id===pergunta_id) &&
            !auditarPedagogia([{...t,perguntas:[q]}])[0].alertas.length) {
          item.momento=true;
          usados.add(youtube_id);
        }
        itens.push(item);
      }
    }
    if(itens.length) resultado[id]=itens;
  }
  return resultado;
}
