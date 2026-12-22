// Triagem privada. A auditoria não altera a autoria nem o vínculo de publicação (ADR 007).
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {perguntaGeral,versaoPergunta} from './evidencia.mjs';

const juizos = ['confirmada','parcial','contraditoria'];
const conceituais = new Set(['objetivo','principio','comparacao','continuacao']);
const geral = q => perguntaGeral(q) && conceituais.has(q.tipo);
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const versao = versaoPergunta;
const assinatura = t => hash([t.tecnica_id,t.inicio_seg,t.fim_seg,t.evidencia,t.confianca]);

function vinculada(q,id,inicio,fim) {
  return perguntaGeral(q) || (q.youtube_id===id && Number.isSafeInteger(q.timestamp_seg)
    && inicio<=q.timestamp_seg && q.timestamp_seg<fim);
}

let base;
function tecnicasPublicadas() {
  try {
    return base ??= JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url),'utf8')).tecnicas;
  } catch(e) {
    if(e.code==='ENOENT') return [];
    throw e;
  }
}

// Reutiliza o vídeo que já vai ao Gemini. Nenhum dado de treino acompanha as questões.
export function prepararAuditoria(pedido,youtube_id,tecnicas,inicio,fim,fichas=tecnicasPublicadas()) {
  const perguntas=[];
  for(const {id} of tecnicas) {
    const ficha=fichas.find(t=>t.id===id);
    if(!ficha?.videos?.some(v=>v.youtube_id===youtube_id)) continue;
    for(const q of ficha.perguntas??[]) {
      if(q.origem_quiz || geral(q) || !vinculada(q,youtube_id,inicio,fim) || !q.alternativas?.[q.correta]) continue;
      perguntas.push({id,q,youtube_id,versao:versao(id,q)});
    }
  }
  if(!perguntas.length) return perguntas;
  pedido.systemInstruction.parts.push({text:
    'Em auditoria, compare cada [índice, técnica, pergunta, resposta marcada, segundo opcional] com a execução visível. '+
    'Use o índice de pergunta fornecido e o início exato em segundos de um trecho da mesma técnica contendo o segundo indicado. '+
    'confirmada exige demonstração completa, contraditoria exige ação incompatível visível, parcial indica apoio incompleto. '+
    'Justifique em português com o gesto observado em até 300 caracteres. Omita questões sem evidência. Não invente trechos.'});
  pedido.contents[0].parts.push({text:JSON.stringify({perguntas:perguntas.map(({id,q},i)=>
    [i,id,q.enunciado,q.alternativas[q.correta],...(q.timestamp_seg==null?[]:[q.timestamp_seg])])})});
  const esquema=pedido.generationConfig.responseSchema;
  const properties={pergunta:{type:'INTEGER',minimum:0,maximum:perguntas.length-1},
    inicio_seg:{type:'INTEGER'},status:{type:'STRING',enum:juizos},motivo:{type:'STRING'}};
  esquema.properties.auditoria={type:'ARRAY',items:{type:'OBJECT',properties,required:Object.keys(properties)}};
  esquema.required.push('auditoria');
  return perguntas;
}

function trechoValido(t,id,q,youtube_id) {
  return t?.tecnica_id===id && Number.isSafeInteger(t.inicio_seg) && t.inicio_seg>=0 &&
    Number.isSafeInteger(t.fim_seg) && t.fim_seg>t.inicio_seg && t.fim_seg-t.inicio_seg<=30 &&
    vinculada(q,youtube_id,t.inicio_seg,t.fim_seg) && typeof t.evidencia==='string' && t.evidencia.trim() &&
    ['alta','media','baixa'].includes(t.confianca);
}
const juizoValido = r=>juizos.includes(r?.status) && typeof r.motivo==='string' && r.motivo.trim() && r.motivo.length<=300;

export function lerAuditoria(respostas,perguntas,trechos) {
  if(!Array.isArray(respostas)) return [];
  const registros=[];
  for(const r of respostas) {
    if(!juizoValido(r) || !Number.isSafeInteger(r.pergunta)) continue;
    const pergunta=perguntas[r.pergunta];
    if(!pergunta) continue;
    const {id,q,youtube_id,versao}=pergunta;
    const fontes=trechos.filter(t=>t.inicio_seg===r.inicio_seg && trechoValido(t,id,q,youtube_id));
    if(fontes.length!==1) continue;
    registros.push({tecnica_id:id,youtube_id,versao,trecho:assinatura(fontes[0]),status:r.status,motivo:r.motivo.trim()});
  }
  return registros;
}

function fontesAtuais(t,q,versao,porId) {
  const fontes=[];
  for(const {youtube_id} of t.videos??[]) {
    const v=porId.get(youtube_id);
    if(!['aprovado','analisado','revisao'].includes(v?.status) || v.oficial===false || v.disponivel===false ||
      !v.tecnicas?.some(x=>x.id===t.id)) continue;
    for(const r of v.auditoria??[]) {
      if(!juizoValido(r) || r.versao!==versao || r.tecnica_id!==t.id || r.youtube_id!==youtube_id) continue;
      const corresponde=x=>trechoValido(x,t.id,q,youtube_id) && assinatura(x)===r.trecho;
      const original=v.trechos?.find(corresponde);
      const trecho=original??v.complemento?.trechos?.find(corresponde);
      if(!trecho || trecho.fim_seg>v.duracao_seg) continue;
      fontes.push({...trecho,youtube_id,status:r.status,motivo:r.motivo,aprovada:!!original && v.status==='aprovado'});
    }
  }
  return fontes;
}

export function auditar(tecnicas,lista) {
  const porId=new Map(lista.map(v=>[v.youtube_id,v]));
  return tecnicas.flatMap(t=>(t.perguntas??[]).map((q,i)=>{
    const chave=versao(t.id,q);
    const item={tecnica_id:t.id,pergunta_id:q.id??t.id+'-'+chave.slice(0,16),numero:i+1,
      youtube_id:q.youtube_id??null,enunciado:q.enunciado,resposta:q.alternativas?.[q.correta],fontes:[]};
    if(geral(q)) return {...item,status:'geral',motivo:'Questão conceitual sem vínculo com um vídeo.'};
    const fontes=fontesAtuais(t,q,chave,porId);
    if(!fontes.length) return {...item,status:'sem_evidencia',motivo:'Sem comparação válida para a pergunta e os trechos atuais.'};
    const conflito=new Set(fontes.map(f=>f.status)).size>1;
    const pendente=fontes.some(f=>!f.aprovada || f.confianca!=='alta');
    const fonte=fontes.find(f=>f.status==='contraditoria')??fontes[0];
    const motivo=conflito ? 'Pareceres divergentes. Revise as demonstrações.' :
      (pendente ? 'Aguardando validação do trecho ou confiança limitada. ' : '')+fonte.motivo;
    return {...item,fontes,youtube_id:fonte.youtube_id,status:conflito||pendente?'parcial':fonte.status,
      sugestao:fonte.status,motivo};
  }));
}
