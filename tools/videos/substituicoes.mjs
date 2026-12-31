import {pisoTecnico} from './qualidade.mjs';
// A extensão da fila usa o mesmo executor, histórico e reserva prévia do acervo.
import {propostaAula} from './aulas-guias.mjs';
import {join} from 'node:path';
import {alvos,pesquisar} from './pesquisador.mjs';
import {controle,gravarEstado} from './cota.mjs';
import {analisarVideo,consultarVideos} from './apis.mjs';
import {janelas,consolidarResultados,falhaTemporaria,pausarServico,priorizarExame} from './acervo.mjs';

function necessidades(lista,lote) {
  return alvos(lista.map(v=>lote.falhas?.[v.youtube_id]==='YouTube indisponível'
    ? {...v,status:'indisponivel'}:v));
}

export function propostas(lista,lote) {
  const indice=new Map(lista.map(v=>[v.youtube_id,v]));
  return necessidades(lista,lote).flatMap(alvo=>{
    const busca=lote.pesquisas?.find(p=>!p.portugues && p.tecnica_id===alvo.tecnica_id);
    if(!busca?.candidatos?.length) return [{...alvo,status:busca?.erro??(busca?'Sem alternativa elegível':'A pesquisar')}];
    return busca.candidatos.map(candidato=>{
      const v=indice.get(candidato);
      const qualidade=v?.qualidade?.[alvo.tecnica_id];
      const trechos=v?.trechos?.filter(t=>t.tecnica_id===alvo.tecnica_id)??[];
      const status=lote.errosExtras?.[candidato]??(
        !v || v.status==='rejeitado' || v.status==='indisponivel'?'Descartado':
        v.status==='candidato'?'Revalidar disponibilidade':
        !v.modelo?'A analisar':
        !trechos.length || pisoTecnico(qualidade)<70?'Buscar outra fonte':
        !qualidade?'Sem nota':
        pisoTecnico(qualidade)<85?'Abaixo da nota automática':'Verificar critérios automáticos');
      return {...alvo,candidato,titulo:v?.titulo,canal:v?.canal,url:'https://www.youtube.com/watch?v='+candidato,
        nota:qualidade?.nota,qualidade,trechos,status};
    }).sort((a,b)=>(b.nota??-1)-(a.nota??-1));
  });
}

function pendentes(lista,lote) {
  const ids=new Set([...(lote.expansao??[]),...(lote.pesquisas??[]).flatMap(p=>p.candidatos??[])]);
  return lista.filter(v=>!lote.errosExtras?.[v.youtube_id] && !v.avaliadoEm &&
    !['rejeitado','indisponivel'].includes(v.status) &&
    (v.oficial ? v.modelo && !v.revisado : ids.has(v.youtube_id) && !v.modelo));
}

function proxima(lista,lote) {
  return necessidades(lista,lote).find(a=>!lote.pesquisas?.some(p=>!p.portugues && p.tecnica_id===a.tecnica_id));
}

// Guias não têm vídeo original. A primeira demonstração fica no cofre,
// sujeita à mesma análise e aprovação das demais ampliações.
function guiaPendente(lista,lote,guias) {
  return proximoGuia(lista,lote,guias.filter(g=>g.defende?.length)) ??
    proximoGuia(lista,lote,guias.filter(g=>!g.defende?.length));
}

function proximoGuia(lista,lote,guias) {
  const conhecidos = new Set(lista.flatMap(v => v.tecnicas.map(t => t.id)));
  for (const p of lote.pesquisas ?? []) conhecidos.add(p.tecnica_id);
  const g = guias.find(g => !conhecidos.has(g.id));
  if (g) return {guia:true, tecnica_id:g.id, nome:g.nome, motivo:'Guia sem demonstração'};
  // Dê uma chance a cada guia antes da segunda busca. Não refaça análise
  // anterior nem substitua decisões humanas ou vídeos que aguardam análise.
  const porId = new Map(lista.map(v=>[v.youtube_id,v]));
  for (const guia of guias) {
    const pesquisas=(lote.pesquisas??[]).filter(p=>p.tecnica_id===guia.id);
    // O primeiro vídeo também pode ter vindo do lote DF e não de uma pesquisa.
    if (!pesquisas.length && lote.defesas?.[guia.id]) pesquisas.push({guia:true,
      candidatos:lista.filter(v=>v.tecnicas.some(t=>t.id===guia.id)).map(v=>v.youtube_id)});
    if (pesquisas.length!==1 || !pesquisas[0].guia || pesquisas[0].segunda || pesquisas[0].erro) continue;
    const [id]=pesquisas[0].candidatos??[];
    const v=porId.get(id);
    const fontes=lista.filter(x=>x.tecnicas.some(t=>t.id===guia.id));
    if (fontes.length!==(id?1:0) || (id && (!v || fontes[0]!==v || v.oficial || v.revisado || ['aprovado','rejeitado'].includes(v.status)))) continue;
    if (!id || v.status==='indisponivel' || (v.modelo && (pisoTecnico(v.qualidade?.[guia.id])<70 || (guia.defende?.length && !propostaAula(v,guia)?.completo) ||
        !v.trechos.some(t=>t.tecnica_id===guia.id && t.confianca==='alta' && t.fim_seg-t.inicio_seg<=30)))) {
      return {guia:true, tecnica_id:guia.id, nome:guia.nome, segunda:true, motivo:'Guia sem demonstração compatível'};
    }
  }
}

export function portuguesPendente(lista,lote,tecnicas) {
  const ocupadas=new Set((lote.pesquisas??[]).filter(p=>p.portugues).map(p=>p.tecnica_id));
  for (const v of lista) if (v.oficial ? v.status==='indisponivel' : !['rejeitado','indisponivel'].includes(v.status))
    for (const t of v.tecnicas) ocupadas.add(t.id);
  const t=tecnicas.filter(t=>t.videos?.length===1 && !/^pt(-|$)/i.test(t.videos[0].idioma) &&
    !ocupadas.has(t.id)).sort((a,b)=>a.nivel-b.nivel)[0];
  if(t) return {portugues:true,tecnica_id:t.id,nome:t.nome,youtube_id:t.videos[0].youtube_id,motivo:'Aula sem vídeo em português'};
}

// Uma aula focada pode complementar uma revisão geral mesmo quando ela está disponível.
export function aulaExame(lista,lote,tecnicas,foco) {
  const vistos=new Set((lote.pesquisas??[]).map(p=>p.tecnica_id));
  for(const v of lista) if(v.oficial===false && !['indisponivel','rejeitado'].includes(v.status))
    for(const t of v.tecnicas) vistos.add(t.id);
  const fila=new Set(lote.pendentes??[]);
  const naFila=t=>Number(t.videos.some(v=>fila.has(v.youtube_id)));
  const t=tecnicas.filter(t=>t.bloco<=10 && (!foco || foco.has(t.id)) && !vistos.has(t.id) &&
    !t.fontesExtras?.length && t.videos?.length && t.videos.every(v=>v.revisao && !v.recortes?.length))
    .sort((a,b)=>Number(!!b.obrigatoria)-Number(!!a.obrigatoria)||naFila(a)-naFila(b)||a.bloco-b.bloco)[0];
  if(t) return {especifica:true,tecnica_id:t.id,nome:t.nome,youtube_id:t.videos[0].youtube_id,motivo:'Exame só com revisão geral'};
}

export function temExtras(lista,lote,guias=[],tecnicas=[]) {
  return !!(aulaExame(lista,lote,tecnicas) || pendentes(lista,lote).length || proxima(lista,lote) || guiaPendente(lista,lote,guias) || portuguesPendente(lista,lote,tecnicas));
}

// Até uma busca e três janelas extras por dia enquanto a fila original estiver ativa.
// Uma pesquisa serve a todos os vídeos problemáticos da mesma técnica.
// `foco`: enquanto o exame tem vídeo na fila, só entram complementos das técnicas do exame sem trecho.
export async function complementarFila(banco,lote,dir,checkpoint,buscar=pesquisar,equipe={},guias=[],tecnicas=[],{publicados,foco}={}) {
  const cota=controle(dir);
  const {renova,ate,limites,modelo}=cota.resumo();
  if(lote.servicoAte>Date.now() || ate || !limites || modelo!=='gemini-3.6-flash') return;
  const salvar=()=>{gravarEstado(join(dir,'fila.json'),lote); checkpoint();};
  const lista=priorizarExame(banco.listar(),tecnicas,publicados);
  const noFoco=v=>!foco || v.tecnicas.some(t=>foco.has(t.id));
  const prioridades=equipe.revisar?.(lista).filter(r=>r.proxima==='Pesquisar substituição')??[];
  const ativos=necessidades(lista,lote).filter(a=>(!foco || foco.has(a.tecnica_id)) && !lote.pesquisas?.some(p=>!p.portugues && p.tecnica_id===a.tecnica_id));
  const trocaPrioritaria=ativos.find(a=>prioridades.some(r=>r.video===a.youtube_id && r.tecnicas.includes(a.tecnica_id)))??ativos[0]??(foco?undefined:portuguesPendente(lista,lote,tecnicas));
  const guia=foco?undefined:guiaPendente(lista,lote,guias);
  // Revezamento por pesquisa concluída, sem ampliar o limite diário.
  const ultima=lote.pesquisas?.at(-1);
  const especifica=aulaExame(lista,lote,tecnicas,foco);
  const comum=guia && (!trocaPrioritaria || !ultima?.guia) ? guia : trocaPrioritaria;
  const alvo=especifica && (!ultima?.especifica || !comum) ? especifica : comum;
  if(!alvo && !pendentes(lista,lote).some(noFoco)) return;
  if(lote.extras?.renova!==renova) lote.extras={renova,pedidos:0,buscas:0};
  const extra=lote.extras;
  const principal=lote.pendentes.length>0;
  if(alvo && extra.buscas<(principal?1:4)) {
    extra.buscas++;
    salvar();
    let fontes;
    try { fontes=await buscar(alvo,lista); }
    catch {
      const n=(lote.errosBusca??={})[alvo.tecnica_id]=(lote.errosBusca[alvo.tecnica_id]??0)+1;
      if(n>=3) (lote.pesquisas??=[]).push({...alvo,erro:'Pesquisa inconclusiva após 3 tentativas'});
      salvar();
    }
    if(fontes) {
      const candidatos=[];
      for(const meta of fontes.slice(0,alvo.guia || alvo.portugues ? 1 : 2)) {
        if (!meta.disponivel || (alvo.portugues && !/^pt(-|$)/i.test(meta.idioma)) || lista.some(v => v.youtube_id === meta.youtube_id)) continue;
        banco.candidato(meta.youtube_id,alvo.tecnica_id,alvo.guia ? alvo.nome : undefined);
        if (alvo.guia) (lote.expansao??=[]).push(meta.youtube_id);
        banco.verificar([banco.obter(meta.youtube_id)],[meta]);
        candidatos.push(meta.youtube_id);
      }
      (lote.pesquisas??=[]).push({...alvo,candidatos,em:Date.now()});
      salvar();
    }
  }
  const fila=priorizarExame(pendentes(banco.listar(),lote).filter(noFoco),tecnicas,publicados);
  // Uma pesquisa recém-feita não deve aguardar todas as ampliações antigas.
  // Priorize o primeiro candidato de guia dentro da vaga de ampliação.
  const novos=new Set(lote.expansao??[]);
  const expansao=fila.filter(v=>!v.oficial && novos.has(v.youtube_id));
  const defesas=new Set(guias.filter(g=>g.defende?.length).map(g=>g.id));
  expansao.sort((a,b)=>Number(defesas.has(b.tecnicas[0]?.id))-Number(defesas.has(a.tecnicas[0]?.id)));
  const catalogo=new Map(guias.map(g=>[g.id,g.nome]));
  const i=expansao.findIndex(v=>v.tecnicas.length===1 && catalogo.has(v.tecnicas[0].id) &&
    catalogo.get(v.tecnicas[0].id)===v.tecnicas[0].nome);
  const primeiro=i<0 ? expansao.shift() : expansao.splice(i,1)[0];
  const revisao=fila.filter(v=>v.oficial);
  const troca=fila.filter(v=>!v.oficial && !novos.has(v.youtube_id));
  const ordem=[primeiro,revisao.shift(),troca.shift(),...expansao,...troca,...revisao];
  for(const item of ordem.filter(Boolean)) {
    if(extra.pedidos>=(principal?3:18) || cota.resumo().ate || cota.resumo().renova!==renova) return;
    const id=item.youtube_id;
    let v=banco.obter(id);
    try {
      if(v.status==='candidato') {
        banco.verificar([v],await (equipe.verificar??consultarVideos)([id]));
        v=banco.obter(id);
      }
      if(!v.disponivel) { (lote.errosExtras??={})[id]='Vídeo indisponível'; salvar(); continue; }
      const partes=janelas(v.duracao_seg,limites.tpm);
      const assinatura=JSON.stringify([v.titulo,v.vinculo,partes]);
      const parcial=(lote.janelasExtras??={})[id]??={assinatura,resultados:[]};
      if(parcial.assinatura!==assinatura) {
        (lote.errosExtras??={})[id]='Metadados alterados, conferir manualmente';
        salvar();
        continue;
      }
      for(const janela of partes.slice(parcial.resultados.length)) {
        if(extra.pedidos>=(principal?3:18) || cota.resumo().renova!==renova) return;
        extra.pedidos++;
        gravarEstado(join(dir,'fila.json'),lote);
        parcial.resultados.push(await (equipe.analisar??analisarVideo)(v,dir,janela));
        salvar();
      }
      const resultado=consolidarResultados(parcial.resultados);
      if(v.oficial) banco.complementar(v,resultado);
      else banco.analisar(v,resultado);
      delete lote.janelasExtras[id];
      salvar();
    } catch(e) {
      if(e.ate) return;
      if(falhaTemporaria(e)) {
        pausarServico(lote);
        salvar();
        return;
      }
      if(!e.respostaInvalida && !Number.isInteger(e.status)) throw e;
      const n=(lote.tentativasExtras??={})[id]=(lote.tentativasExtras[id]??0)+1;
      if(n>=3 || e.respostaInvalida) (lote.errosExtras??={})[id]='Análise inconclusiva, revisar';
      salvar();
      return;
    }
  }
}
