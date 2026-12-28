import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {aReconferir,reconferir,POR_RODADA,TAREFA,TENTATIVAS} from '../videos/reconferir.mjs';
import {gerarQuizAutomatico} from '../videos/quiz-auto.mjs';
import {versaoPergunta} from '../videos/evidencia.mjs';

const alternativas=['Apoia o pé','Segura a manga','Levanta o quadril','Afasta os joelhos'];
const explicacoes=['O apoio distribui o peso.','A manga está livre.','O quadril continua baixo.','As pernas ficam próximas.'];
const pergunta=(id,tipo='detalhe')=>({id,tipo,enunciado:'Como o atleta mantém a base em '+id+'?',alternativas,correta:0,explicacoes,explicacao:explicacoes[0]});
function caso(n=1) {
  const tecnicas=[],lista=[],analises={},em='2026-01-14T01:00:00Z';
  for(let i=1;i<=n;i++) {
    const id='F0'+i,youtube_id='abcdefghij'+i;
    const trecho={tecnica_id:id,inicio_seg:70,fim_seg:100,confianca:'alta',evidencia:'Evidência não exportável'};
    tecnicas.push({id,videos:[{youtube_id}],perguntas:[pergunta(id+'-Q1'),pergunta(id+'-Q2','principio')]});
    lista.push({youtube_id,oficial:true,disponivel:true,modelo:'m',status:'analisado',avaliadoEm:em,duracao_seg:600,tecnicas:[{id,nome:'T'}],trechos:[trecho],
      qualidade:{[id]:{nota:90,criterios:{seguranca:90,compatibilidade:90}}},auditoria:[{tecnica_id:id,youtube_id,versao:'antiga',trecho:'x',status:'confirmada',motivo:'Pergunta antiga'}]});
    analises[youtube_id]={origem:'automatica',status:'aprovado',revisado:em,trechos:[{...trecho}]};
  }
  const banco={listar:()=>structuredClone(lista),obter:id=>lista.find(v=>v.youtube_id===id),
    reconferir:(v,auditoria,reconferido)=>Object.assign(lista.find(x=>x.youtube_id===v.youtube_id),{auditoria,reconferido})};
  return {tecnicas,lista,analises,banco};
}
function ambiente(t,responder) {
  const dir=mkdtempSync(join(tmpdir(),'reconferir-')),antes={fetch:globalThis.fetch,GEMINI_MODEL:process.env.GEMINI_MODEL,GEMINI_API_KEY:process.env.GEMINI_API_KEY};
  Object.assign(process.env,{GEMINI_MODEL:'gemini-3.6-flash',GEMINI_API_KEY:'teste'});
  t.after(()=>{ globalThis.fetch=antes.fetch; for(const k of ['GEMINI_MODEL','GEMINI_API_KEY']) antes[k]===undefined?delete process.env[k]:process.env[k]=antes[k]; rmSync(dir,{recursive:true,force:true}); });
  writeFileSync(join(dir,'cota.json'),JSON.stringify({inicio:1,limites:{modelo:'gemini-3.6-flash',rpm:5,rpd:20,tpm:250000,gratuito:true},historico:[]}));
  const pedidos=[];
  globalThis.fetch=async (url,o)=>{ pedidos.push(JSON.parse(o.body)); return responder(); };
  return {dir,pedidos,cota:()=>JSON.parse(readFileSync(join(dir,'cota.json'),'utf8')).historico};
}
const resposta=texto=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:texto}]}}],usageMetadata:{promptTokenCount:10,totalTokenCount:12}});
const confirma=()=>resposta(JSON.stringify({auditoria:[{pergunta:0,inicio_seg:70,status:'confirmada',motivo:'Mostra o apoio do pé.'}]}));

test('só volta o vídeo que está no ar e cuja pergunta mudou',()=>{
  const c=caso(),ver=()=>aReconferir(c.tecnicas,c.lista,c.analises).length;
  assert.equal(ver(),1);
  const [v]=c.lista,antes=structuredClone(v),a=c.analises[v.youtube_id];
  for(const mudar of [()=>v.status='rejeitado',()=>v.disponivel=false,()=>v.oficial=false,()=>v.analiseVencida=true,()=>delete v.modelo,
    ()=>v.trechos[0].evidencia='outra',()=>v.auditoria[0].versao=versaoPergunta('F01',c.tecnicas[0].perguntas[0])]) {
    mudar();
    assert.equal(ver(),0,String(mudar));
    for(const k of Object.keys(v)) delete v[k];
    Object.assign(v,structuredClone(antes)); // volta ao começo
    assert.equal(ver(),1);
  }
  a.status='rejeitado';
  assert.equal(ver(),0);
});

test('um pedido com a janela do trecho religa a pergunta e não muda trecho, nota nem data',async t=>{
  const c=caso(),{dir,pedidos,cota}=ambiente(t,confirma),antes=structuredClone(c.lista[0]);
  assert.deepEqual(gerarQuizAutomatico(c.tecnicas,c.lista,c.analises),{});
  let gravou=0;
  const rodar=()=>reconferir({...c,lote:{},dir,persistir:()=>gravou++});
  assert.equal(await rodar(),1);
  const [video,trechos,perguntas]=pedidos[0].contents[0].parts;
  assert.deepEqual(video.videoMetadata,{startOffset:'65s',endOffset:'105s'});
  assert.deepEqual(JSON.parse(trechos.text),{trechos:[{tecnica_id:'F01',inicio_seg:70,fim_seg:100}]});
  assert.equal(JSON.parse(perguntas.text).perguntas.length,1); // a de princípio é conceitual e não depende de vídeo
  const {auditoria,reconferido,...resto}=c.lista[0],{auditoria:velha,...original}=antes;
  assert.deepEqual(resto,original);
  assert.equal(auditoria.length,1);
  assert.notEqual(auditoria[0].versao,velha[0].versao);
  assert.deepEqual(Object.keys(gerarQuizAutomatico(c.tecnicas,c.lista,c.analises)),['F01']);
  assert.equal(cota()[0].id,TAREFA);
  assert.equal(await rodar(),0); // já conferido: não gasta outro pedido
  assert.equal(pedidos.length,1);
  assert.ok(gravou && reconferido);
  c.tecnicas[0].perguntas[0].enunciado='Pergunta editada de novo?';
  assert.equal(aReconferir(c.tecnicas,c.lista,c.analises).length,1);
});

test('vídeo que não mostra nenhuma pergunta não volta todo dia',async t=>{
  const c=caso(),{dir,pedidos}=ambiente(t,()=>resposta('{"auditoria":[]}'));
  await reconferir({...c,lote:{},dir,persistir(){}});
  await reconferir({...c,lote:{},dir,persistir(){}});
  assert.equal(pedidos.length,1);
  assert.deepEqual(c.lista[0].auditoria,[]);
});

test('respeita o limite por rodada, a queda do serviço e a resposta ilegível',async t=>{
  const muitos=caso(6),{dir,pedidos}=ambiente(t,confirma);
  assert.equal(await reconferir({...muitos,lote:{},dir,persistir(){}}),POR_RODADA);
  assert.equal(pedidos.length,POR_RODADA);
  assert.equal(await reconferir({...muitos,lote:{},dir,fim:Date.now()-1,persistir(){}}),0);

  const um=ambiente(t,confirma);
  assert.equal(await reconferir({...caso(6),lote:{},dir:um.dir,limite:1,persistir(){}}),1);
  assert.equal(await reconferir({...caso(6),lote:{},dir:um.dir,limite:0,persistir(){}}),0);
  assert.equal(um.pedidos.length,1);

  const fora=caso(3),b=ambiente(t,()=>new Response('',{status:503}));
  assert.equal(await reconferir({...fora,lote:{},dir:b.dir,persistir(){}}),0);
  assert.equal(b.pedidos.length,1); // para no primeiro: insistir só gasta cota
  assert.equal(aReconferir(fora.tecnicas,fora.lista,fora.analises).length,3);

  const ruim=caso(),r=ambiente(t,()=>resposta('texto solto')),lote={};
  for(let i=0;i<TENTATIVAS+2;i++) await reconferir({...ruim,lote,dir:r.dir,persistir(){}});
  assert.equal(r.pedidos.length,TENTATIVAS);
  assert.deepEqual(lote.reconferencia,{});
});
