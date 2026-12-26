// Fronteira de publicação dos guias. Nenhum registro bruto da fila é serializado.
import { consolidarAula, fonteGuias } from './aulas-guias.mjs';
import { trechosAutomaticos } from './curadoria.mjs';
import { auditarPedagogia } from './pedagogia.mjs';
import { alvos } from './pesquisador.mjs';
import { pesos } from './qualidade.mjs';

const idVideo = id => typeof id==='string' && /^[\w-]{11}$/.test(id);
const nota = n => Number.isInteger(n) && n >= 0 && n <= 100;
const idioma = s => typeof s==='string' && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(s) ? s.split('-')[0].toLowerCase() : '';
const corresponde = (v,g) => v.tecnicas?.length===1 && v.tecnicas[0].id===g.id && v.tecnicas[0].nome===g.nome;

function elegivel(v, g, agora) {
  if (v.oficial!==false || !corresponde(v,g) || v.analiseVencida || !idVideo(v.youtube_id) || !v.modelo || !v.disponivel ||
      !['analisado','aprovado'].includes(v.status) || (v.revisado && v.status!=='aprovado') ||
      !Number.isSafeInteger(v.duracao_seg) || v.duracao_seg<=0 ||
      v.auditoria?.some(x=>x.status==='contraditoria')) return false;
  // O banco já confere o vínculo e a validade da consulta ao listar().
  const idade = agora-Date.parse(v.verificado);
  if (!Number.isFinite(idade) || idade<0 || idade>7*86400000) return false;
  const q=v.qualidade?.[g.id];
  if (!nota(q?.nota) || !Object.keys(pesos).every(k=>nota(q.criterios?.[k]))) return false;
  const calculada=Math.round(Object.entries(pesos).reduce((n,[k,peso])=>n+q.criterios[k]*peso,0)/100);
  if (calculada!==q.nota) return false;
  return trechosAutomaticos(v).some(t=>valido(t,g,v));
}

// Uma aula continua sendo um complemento do guia e não altera notas, exame ou IDs.
// Os IDs e os segundos são revalidados contra as respectivas fontes de alta confiança.
export function aulasAutomaticas(lista,lote,guias=fonteGuias(),agora=Date.now()) {
  const permitidos=new Set(lote.expansao??[]);
  const candidatos=lista.filter(v=>permitidos.has(v.youtube_id) && !lote.errosExtras?.[v.youtube_id]);
  const saida={};
  for (const g of guias) {
    if (!/^[A-Z]{2}\d{2}$/.test(g.id) || !g.defende?.length || g.revisao_professor) continue;
    const fontes=candidatos.filter(v=>elegivel(v,g,agora));
    const aula=consolidarAula(g,fontes);
    if (!aula?.completo) continue;
    const perguntas=aula.quiz.perguntas;
    const indices=new Set(perguntas.filter(p=>!p.youtube_id).map(p=>p.correta));
    if (indices.size<2 || auditarPedagogia([{...g,perguntas}]).some(x=>x.alertas.length)) continue;
    const videos=[];
    for (const d of aula.demonstracoes) {
      const {youtube_id,inicio_seg,fim_seg}=d;
      if (!perguntas.some(p=>p.youtube_id===youtube_id)) continue;
      const v=fontes.find(x=>x.youtube_id===youtube_id);
      if (!v || fim_seg>v.duracao_seg ||
          !trechosAutomaticos(v).some(t=>valido(t,g,v) && t.inicio_seg===inicio_seg &&
            t.fim_seg===fim_seg && t.evidencia===d.evidencia)) continue;
      videos.push({youtube_id,inicio_seg,fim_seg,idioma:idioma(v.idioma)});
    }
    if (!videos.length || videos.length>2 || perguntas.length!==5+videos.length ||
        perguntas.some(p=>p.youtube_id && !videos.some(v=>v.youtube_id===p.youtube_id && p.timestamp_seg===v.inicio_seg))) continue;
    videos.sort((a,b)=>Number(b.idioma==='pt')-Number(a.idioma==='pt'));
    saida[g.id]={videos,perguntas};
  }
  return saida;
}

// Sobreposição reversível. Só ocupa uma vaga livre em português ou substitui
// uma fonte indisponível, inadequada ou sem demonstração. Não transfere seu quiz.
export function exportarAlternativas(lista,lote,tecnicas,agora=Date.now()) {
  const trocar=new Set(alvos(lista).map(x=>x.tecnica_id+":"+x.youtube_id));
  const indice=new Map(lista.map(v=>[v.youtube_id,v]));
  const saida={};
  for (const t of tecnicas) {
    if (!t.videos?.length || t.videos.length>2) continue;
    const ausentes=t.videos.filter(x=>trocar.has(t.id+":"+x.youtube_id) && !indice.get(x.youtube_id)?.revisado);
    const geral=t.bloco<=10 && t.videos.every(x=>x.revisao && !x.recortes?.length);
    if (!geral && !ausentes.length && (t.videos.length===2 || t.videos.some(x=>idioma(x.idioma)==='pt'))) continue;
    if(geral && !ausentes.length && t.videos.length===2) {
      const revisao=t.videos.findLast(x=>indice.has(x.youtube_id) && !indice.get(x.youtube_id).revisado);
      if(!revisao) continue;
      ausentes.push(revisao);
    }
    const ids=new Set([...(lote.expansao??[]),...(lote.pesquisas??[]).filter(p=>p.tecnica_id===t.id && !p.erro).flatMap(p=>p.candidatos??[])]);
    const fontes=[...ids].map(id=>indice.get(id)).filter(v=>v && !lote.errosExtras?.[v.youtube_id] &&
      !t.videos.some(x=>x.youtube_id===v.youtube_id) && elegivel(v,t,agora) && (geral || ausentes.length || idioma(v.idioma)==='pt'));
    fontes.sort((a,b)=>Number(idioma(b.idioma)==='pt')-Number(idioma(a.idioma)==='pt') || b.qualidade[t.id].nota-a.qualidade[t.id].nota);
    if (!fontes.length) continue;
    saida[t.id]=fontes.slice(0,ausentes.length||1).map((v,i)=>{
      const {inicio_seg,fim_seg}=trechosAutomaticos(v).find(x=>valido(x,t,v));
      return {youtube_id:v.youtube_id,idioma:idioma(v.idioma),inicio_seg,fim_seg,...(ausentes[i]?{substitui:ausentes[i].youtube_id}:{})};
    });
  }
  return saida;
}

function valido(x,t,v) {
  return x.tecnica_id===t.id && Number.isInteger(x.inicio_seg) && Number.isInteger(x.fim_seg) &&
    x.inicio_seg>=0 && x.inicio_seg<x.fim_seg && x.fim_seg<=v.duracao_seg && typeof x.evidencia==='string' && x.evidencia.trim().length>0;
}
