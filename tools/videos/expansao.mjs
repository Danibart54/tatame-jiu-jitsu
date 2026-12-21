// Uma expansão não substitui o vídeo da ficha. Os candidatos ficam no cofre até a revisão.
import {propostaAula,consolidarAula,fonteGuias} from './aulas-guias.mjs';
import {consultarVideos} from './apis.mjs';

export async function ampliar(banco,lote,itens,consultar=consultarVideos) {
  if(!Array.isArray(itens) || !itens.length || itens.length>150) throw Error('Envie de 1 a 150 candidatos.');
  const lista=banco.listar();
  const tecnicas=new Set(lista.filter(v=>v.oficial).flatMap(v=>v.tecnicas.map(t=>t.id)));
  const vistos=new Set(lista.map(v=>v.youtube_id));
  const novos=[];
  const quantidades=new Map();
  const nomes=new Map();
  const ataques=new Map(Object.entries(lote.defesas??{}));
  for(const v of lista) for(const t of v.tecnicas) {
    nomes.set(t.id,t.nome);
    if(v.oficial || !['rejeitado','indisponivel'].includes(v.status))
      quantidades.set(t.id,(quantidades.get(t.id)??0)+1);
  }
  for(const {id,youtube_id,nova,nome,ataque_id} of itens) {
    if(nova===true) {
      if(typeof id!=='string' || !/^[A-Z]{1,2}\d{2}$/.test(id) || tecnicas.has(id) ||
         !tecnicas.has(ataque_id) || typeof nome!=='string' || !/^[\p{L}\p{M}0-9 /()–-]{5,110}$/u.test(nome) ||
         nome.trim()!==nome || (nomes.has(id) && nomes.get(id)!==nome) ||
         [...nomes].some(([codigo,n])=>codigo!==id && n?.localeCompare(nome,'pt',{sensitivity:'base'})===0) ||
         (ataques.has(id) && ataques.get(id)!==ataque_id)) throw Error('Proposta de defesa inválida.');
      nomes.set(id,nome);
      ataques.set(id,ataque_id);
    }
    if((nova!==true && !tecnicas.has(id)) || typeof youtube_id!=='string' || !/^[\w-]{11}$/.test(youtube_id))
      throw Error('Técnica ou vídeo inválido.');
    if(vistos.has(youtube_id)) continue;
    vistos.add(youtube_id);
    novos.push({id,youtube_id,...(nova===true?{nome,ataque_id}:{})});
  }
  if(!novos.length) return 0;
  const dados=await consultar(novos.map(x=>x.youtube_id));
  if(dados.length!==novos.length || dados.some((v,i)=>v.youtube_id!==novos[i].youtube_id))
    throw Error('Resposta divergente.');
  const metas=dados.filter(v=>v.disponivel);
  if(!metas.length) return 0;
  for(const [i,v] of dados.entries()) if(v.disponivel) {
    const {id}=novos[i];
    const n=(quantidades.get(id)??0)+1;
    if(n>2) throw Error('A técnica já tem duas demonstrações ou candidatos ativos.');
    quantidades.set(id,n);
  }
  for(const [i,v] of dados.entries()) if(v.disponivel) {
    const {id,nome,ataque_id}=novos[i];
    banco.candidato(v.youtube_id,id,nome);
    if(ataque_id) (lote.defesas??={})[id]=ataque_id;
  }
  const indice=new Map(banco.listar().map(v=>[v.youtube_id,v]));
  banco.verificar(metas.map(v=>indice.get(v.youtube_id)),metas);
  (lote.expansao??=[]).push(...metas.map(v=>v.youtube_id));
  return metas.length;
}

export function expansao(lista,lote,guias=fonteGuias()) {
  const indice=new Map(lista.map(v=>[v.youtube_id,v]));
  const fontes=(lote.expansao??[]).map(id=>indice.get(id)).filter(v=>v && !v.oficial && !lote.errosExtras?.[v.youtube_id]);
  const propostas=new Set();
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
      const guia=guias.find(g=>g.id===t.id && g.nome===t.nome);
      const aula=!lote.errosExtras?.[id] && propostaAula(v,guia);
      if (aula && !propostas.has(t.id)) {
        aula.consolidada=consolidarAula(guia,fontes);
        propostas.add(t.id);
      }
      return {...(aula?{aula}:{}),tecnica_id:t.id,ataque_id:lote.defesas?.[t.id],nome:t.nome,candidato:id,titulo:v.titulo,canal:v.canal,nota,trechos,status,
        url:'https://www.youtube.com/watch?v='+id};
    });
  });
}
