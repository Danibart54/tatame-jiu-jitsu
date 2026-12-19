// Uma expansão não substitui o vídeo da ficha. Os candidatos ficam no cofre até a revisão.
import {consultarVideos} from './apis.mjs';

export async function ampliar(banco,lote,itens,consultar=consultarVideos) {
  if(!Array.isArray(itens) || !itens.length || itens.length>150) throw Error('Envie de 1 a 150 candidatos.');
  const lista=banco.listar();
  const tecnicas=new Set(lista.filter(v=>v.oficial).flatMap(v=>v.tecnicas.map(t=>t.id)));
  const vistos=new Set(lista.map(v=>v.youtube_id));
  const novos=[];
  const quantidades=new Map();
  for(const {id,youtube_id} of itens) {
    if(!tecnicas.has(id) || typeof youtube_id!=='string' || !/^[\w-]{11}$/.test(youtube_id))
      throw Error('Técnica ou vídeo inválido.');
    if(vistos.has(youtube_id)) continue;
    vistos.add(youtube_id);
    const n=(quantidades.get(id)??0)+1;
    if(n>3) throw Error('Máximo de três alternativas por técnica no lote.');
    quantidades.set(id,n);
    novos.push({id,youtube_id});
  }
  if(!novos.length) return 0;
  const dados=await consultar(novos.map(x=>x.youtube_id));
  if(dados.length!==novos.length || dados.some((v,i)=>v.youtube_id!==novos[i].youtube_id))
    throw Error('Resposta divergente.');
  const metas=dados.filter(v=>v.disponivel);
  if(!metas.length) return 0;
  for(const [i,v] of dados.entries()) if(v.disponivel) banco.candidato(v.youtube_id,novos[i].id);
  const indice=new Map(banco.listar().map(v=>[v.youtube_id,v]));
  banco.verificar(metas.map(v=>indice.get(v.youtube_id)),metas);
  (lote.expansao??=[]).push(...metas.map(v=>v.youtube_id));
  return metas.length;
}

export function expansao(lista,lote) {
  const indice=new Map(lista.map(v=>[v.youtube_id,v]));
  return (lote.expansao??[]).flatMap(id=>{
    const v=indice.get(id);
    if(!v || v.oficial) return [];
    return v.tecnicas.map(t=>{
      const nota=v.qualidade?.[t.id]?.nota;
      const trechos=v.trechos.filter(x=>x.tecnica_id===t.id);
      const status=lote.errosExtras?.[id]??(
        ['rejeitado','indisponivel'].includes(v.status)?'Descartado':
        !v.modelo?'Na fila de análise':
        !trechos.length || nota<70?'Conferir alternativa':
        v.status==='aprovado'?'Trecho aprovado, aguarda decisão do dono':'Revisão pendente');
      return {tecnica_id:t.id,nome:t.nome,candidato:id,titulo:v.titulo,canal:v.canal,nota,trechos,status,
        url:'https://www.youtube.com/watch?v='+id};
    });
  });
}
