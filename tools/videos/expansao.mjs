// Uma expansão não substitui o vídeo da ficha. Os candidatos ficam no cofre até a revisão.
import {propostaAula,consolidarAula,fonteGuias} from './aulas-guias.mjs';
import {consultarVideos} from './apis.mjs';
import {fileURLToPath} from 'node:url';
import {lerEstado} from './cota.mjs';

const ligacoes=lerEstado(fileURLToPath(new URL('../../data/ligacoes.json',import.meta.url)),{});
const DUAS='A técnica já tem duas demonstrações ou candidatos ativos.';

// Com `recusar`, o item com problema fica de fora e os outros entram. Sem ele, qualquer erro barra o lote.
export async function ampliar(banco,lote,itens,consultar=consultarVideos,recusar) {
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
  const negar=(posicao,motivo)=>{
    if(!recusar) throw Error(motivo);
    recusar(posicao+1,motivo);
  };
  for(const [posicao,item] of itens.entries()) {
    let {id,youtube_id,nova,nome,ataque_id}=item??{};
    // Vídeo que já entrou não precisa provar o vínculo de novo: o lote é relido a cada rodada.
    if(recusar && vistos.has(youtube_id)) continue;
    // Os códigos DF do lote são provisórios. Só converta quando o ataque
    // identifica um guia de defesa de forma inequívoca. Use a ficha, jamais
    // o título do vídeo, como fonte para o nome enviado à análise.
    if(nova===true && /^DF\d{2}$/.test(id)) {
      const guias=fonteGuias().filter(g=>g.defende?.includes(ataque_id));
      // Sem guia e com defesa ligada, ela já virou técnica: o vídeo é o da ficha.
      if(!guias.length && (ligacoes[ataque_id]??[]).some(l=>l.tipo==='defesa')) { negar(posicao,'A defesa desse ataque já é uma técnica.'); continue; }
      if(guias.length===1) ({id,nome}=guias[0]);
    }
    if(nova===true) {
      if(typeof id!=='string' || !/^[A-Z]{1,2}\d{2}$/.test(id) || tecnicas.has(id) ||
         !tecnicas.has(ataque_id) || typeof nome!=='string' || !/^[\p{L}\p{M}0-9 /()–-]{5,110}$/u.test(nome) ||
         nome.trim()!==nome || (nomes.has(id) && nomes.get(id)!==nome) ||
         [...nomes].some(([codigo,n])=>codigo!==id && n?.localeCompare(nome,'pt',{sensitivity:'base'})===0) ||
         (ataques.has(id) && ataques.get(id)!==ataque_id)) { negar(posicao,'Proposta de defesa inválida.'); continue; }
    }
    if((nova!==true && !tecnicas.has(id)) || typeof youtube_id!=='string' || !/^[\w-]{11}$/.test(youtube_id)) { negar(posicao,'Técnica ou vídeo inválido.'); continue; }
    if(nova===true) {
      nomes.set(id,nome);
      ataques.set(id,ataque_id);
    }
    if(vistos.has(youtube_id)) continue;
    // Sem vaga, nem consulta o YouTube.
    if(recusar && (quantidades.get(id)??0)>=2) { negar(posicao,DUAS); continue; }
    vistos.add(youtube_id);
    novos.push({posicao,id,youtube_id,...(nova===true?{nome,ataque_id}:{})});
  }
  if(!novos.length) return 0;
  const dados=await consultar(novos.map(x=>x.youtube_id));
  if(dados.length!==novos.length || dados.some((v,i)=>v.youtube_id!==novos[i].youtube_id))
    throw Error('Resposta divergente.');
  const entram=new Set();
  for(const [i,v] of dados.entries()) if(v.disponivel) {
    const {id,posicao}=novos[i];
    const n=(quantidades.get(id)??0)+1;
    if(n>2) { negar(posicao,DUAS); continue; }
    quantidades.set(id,n);
    entram.add(v);
  }
  const metas=[...entram];
  if(!metas.length) return 0;
  for(const [i,v] of dados.entries()) if(entram.has(v)) {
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
        v.status==='aprovado'?'Trecho aprovado':'Verificar critérios automáticos');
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

// Migração atômica no estado privado, antes da primeira análise dos lotes antigos.
export function vincularDefesas(dados,guias) {
  const {fila,curadoria}=dados;
  let total=0;
  const registros=Object.values(curadoria);
  for(const [id,ataque] of Object.entries(fila.defesas??{})) {
    if(!/^DF\d{2}$/.test(id)) continue;
    const opcoes=guias.filter(g=>g.defende?.includes(ataque));
    if(opcoes.length!==1) continue;
    const g=opcoes[0];
    const fontes=registros.filter(v=>v.candidato?.tecnicas.some(t=>t.id===id));
    if(!fontes.length || fontes.length>2 || fila.defesas[g.id] ||
      registros.some(v=>v.candidato?.tecnicas.some(t=>t.id===g.id)) ||
      fontes.some(v=>v.candidato.tecnicas.length!==1 || v.modelo || v.revisado || v.decisoes?.length ||
        v.trechos?.length || !fila.expansao?.includes(v.youtube_id) || fila.janelasExtras?.[v.youtube_id]?.resultados?.length)) continue;
    for(const v of fontes) {
      v.candidato.tecnicas=[{id:g.id,nome:g.nome}];
      delete v.vinculo; // obriga nova consulta de disponibilidade
      delete fila.janelasExtras?.[v.youtube_id];
      total++;
    }
    fila.defesas[g.id]=ataque;
    delete fila.defesas[id];
  }
  return total;
}
