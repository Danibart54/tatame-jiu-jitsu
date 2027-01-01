import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {controle,bloquear} from '../videos/cota.mjs';
import {fila} from '../videos/fila.mjs';
import {ordenar,ordenarPendentes,priorizarExame,janelas,progresso,recuperarServico,vagasDoDia} from '../videos/acervo.mjs';

function preparar(t) {
  const dir=mkdtempSync(join(tmpdir(),'acervo-'));
  const env=process.env;
  process.env={...env,GEMINI_MODEL:'gemini-3.6-flash',GEMINI_API_KEY:'teste',YOUTUBE_API_KEY:'teste'};
  t.after(()=>{process.env=env;rmSync(dir,{recursive:true,force:true});});
  let ms=Date.parse('2026-01-15T12:00Z');
  t.mock.method(Date,'now',()=>ms);
  const c=controle(dir);
  c.configurar({rpm:5,tpm:250000,rpd:20,gratuito:true});
  const avancar=n=>{ms+=n;};
  avancar(86400000);
  return {dir,c,avancar};
}
function video(id,ids,duracao_seg=60) {
  return {youtube_id:id,tecnicas:ids.map(id=>({id,nome:'Técnica '+id})),trechos:[],duracao_seg,
    disponivel:true,status:'disponivel',oficial:true};
}
const simular=(inicio=0)=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{
  text:JSON.stringify({trechos:[{tecnica_id:'F01',inicio_seg:inicio,fim_seg:inicio+4,
    evidencia:'Simulação',confianca:'alta'}],qualidade:[{tecnica_id:'F01',justificativa:'Aula simulada',
      criterios:{compatibilidade:inicio?0:100,clareza:100,explicacao:100,detalhes:100,seguranca:100,audio:100}}]})
}]}}],usageMetadata:{totalTokenCount:100,promptTokenCount:80}});

test('prioriza maior cobertura, pula análises prontas, rejeitados e candidatos privados',()=>{
  const lista=[video('a',['F01']),video('b',['F01','F02']),video('c',['F03']),
    {...video('d',['F04']),status:'rejeitado'}, {...video('e',['F05']),oficial:false},
    {...video('f',['F06']),status:'candidato',modelo:'anterior'}];
  assert.deepEqual(ordenar(lista),['b','c','a']);
  assert.deepEqual(ordenar(lista,['c']),['c','b','a']);
  assert.deepEqual(janelas(1812,225000),[{inicio:0,fim:1400},{inicio:1385,fim:1812}]);
});
test('retoma a segunda parte após o limite, soma uso e conserva tempos absolutos',async t=>{
  const {dir,avancar,c}=preparar(t);
  const v=video('1234567890a',['F01'],1812);
  const b={listar:()=>[v],obter:()=>v,analisar:(v,r)=>Object.assign(v,r,{status:'analisado'})};
  const inicios=[];
  t.mock.method(globalThis,'fetch',async (url,op)=>{
    const trecho=JSON.parse(op.body).contents[0].parts[0].videoMetadata;
    inicios.push(trecho.startOffset);
    if(inicios.length===1) return simular();
    if(inicios.length===2) return Response.json({error:{message:'PerDay'}},{status:429});
    return simular(1450);
  });
  const a=fila(b,dir);
  a.acervo();
  await assert.rejects(a.rodar(),/Fila salva/);
  assert.equal(a.ler().parciais[v.youtube_id].resultados.length,1);
  assert.equal(progresso([v],a.ler(),c.resumo()).pedidosPrevistos,1);
  const retomada=fila(b,dir,avancar);
  await retomada.rodar(true);
  assert.deepEqual(inicios,['0s','1385s','1385s']);
  assert.deepEqual(v.trechos.map(x=>x.inicio_seg),[0,1450]);
  assert.equal(v.uso.totalTokenCount,200);
  assert.equal(v.qualidade.F01.nota,85);
  assert.equal(v.qualidade.F01.criterios.compatibilidade,50);
  assert.equal(retomada.ler().pendentes.length,0);
});
test('orçamento de mídia considera a duração mesmo em falha e espera 24 h',async t=>{
  const {c,avancar}=preparar(t);
  await assert.rejects(c.executar('a',10,async()=>{throw Error('falhou');},25000),/falhou/);
  avancar(60000);
  await assert.rejects(c.executar('b',10,simular,1000),/horas/);
  avancar(86400000);
  await c.executar('b',10,simular,1000);
  assert.equal(c.resumo().videoSeg,1000);
});
test('revalida links expirados e recupera uma falha transitória sem chamada adicional ao YouTube',async t=>{
  const {dir,avancar,c}=preparar(t);
  const v={...video('1234567890b',['F01']),status:'candidato'};
  const b={listar:()=>[v],obter:()=>v,verificar:()=>{v.status='disponivel';},
    analisar:()=>({...v,status:'analisado',uso:{totalTokenCount:100}})};
  let yt=0,g=0;
  t.mock.method(globalThis,'fetch',async url=>{
    if(url instanceof URL){yt++;return Response.json({items:[]});}
    return ++g===1 ? new Response('',{status:503}) : simular();
  });
  const f=fila(b,dir,avancar);
  f.acervo();
  await f.rodar(true);
  assert.deepEqual([yt,g,c.resumo().uso.rpd],[1,2,2]);
});
test('recupera trava após encerramento do processo e rejeita executor simultâneo',t=>{
  const {dir}=preparar(t);
  mkdirSync(join(dir,'executor.lock'));
  writeFileSync(join(dir,'executor.lock/pid'),'99999999');
  const soltar=bloquear(dir,'executor');
  assert.throws(()=>bloquear(dir,'executor'),/andamento/);
  soltar();
});
test('atravessa vários dias de cota sem exceder pedidos, tokens ou tempo de mídia',async t=>{
  const {dir,c,avancar}=preparar(t);
  const itens=Array.from({length:40},(_,i)=>video(String(i).padStart(11,'0'),['F01'],300));
  const b={listar:()=>itens,obter:id=>itens.find(v=>v.youtube_id===id),
    analisar:(v,r)=>Object.assign(v,r,{status:'analisado'})};
  const dias=new Set();
  const f=t.mock.method(globalThis,'fetch',async()=>{
    const s=c.resumo();
    dias.add(s.renova);
    assert.ok(s.uso.rpd<=18 && s.uso.rpm<=4 && s.uso.tpm<=225000 && s.videoSeg<=25920);
    return simular();
  });
  const a=fila(b,dir,avancar);
  a.acervo();
  await a.rodar(true);
  assert.equal(f.mock.callCount(),40);
  assert.equal(dias.size,3);
  assert.equal(a.ler().pendentes.length,0);
});

test('recupera falhas antigas uma vez e respeita decisões e vídeos indisponíveis',()=>{
  const motivo='Serviço indisponível após três tentativas';
  const lote={pendentes:['a'],falhas:{b:motivo,c:motivo,d:'YouTube indisponível'},tentativas:{b:3}};
  const lista=['a','b','c','d'].map(id=>video(id,['F01']));
  lista[2].revisado=true;
  assert.equal(recuperarServico(lote,lista),1);
  assert.equal(recuperarServico(lote,lista),0);
  assert.deepEqual(lote.pendentes,['a','b']);
  assert.deepEqual(lote.falhas,{c:motivo,d:'YouTube indisponível'});
});

test('503 persistente pausa a rodada e conserva a parte processada ao retomar',async t=>{
  const {dir,avancar,c}=preparar(t);
  const v=video('1234567890a',['F01'],1812);
  const b={listar:()=>[v],obter:()=>v,analisar:(v,r)=>Object.assign(v,r,{status:'analisado'})};
  let n=0;
  t.mock.method(globalThis,'fetch',async()=>{
    n++;
    return n===1 ? simular() : n<=3 ? new Response('',{status:503}) : simular(1450);
  });
  const a=fila(b,dir,avancar);
  a.acervo();
  await a.rodar(true);
  await a.rodar(true);
  assert.equal(n,3);
  assert.equal(a.ler().parciais[v.youtube_id].resultados.length,1);
  assert.deepEqual(a.ler().pendentes,[v.youtube_id]);
  avancar(3600001);
  await a.rodar(true);
  assert.equal(c.resumo().uso.rpd,4);
  assert.equal(a.ler().pendentes.length,0);
  assert.equal(v.trechos.length,2);
});

test('exame vem na frente sem perder vídeo nem interromper análise começada',()=>{
  const tecnicas=[{id:'N1',bloco:12},{id:'E1',bloco:3},{id:'E2',bloco:4},{id:'O1',bloco:3,obrigatoria:true}];
  const lista=[video('n',['N1']),video('e2',['E2']),video('e1',['E1','N1']),video('o',['O1'])];
  lista.push({...video('visto',['E2']),trechos:[{tecnica_id:'E2',inicio_seg:0,fim_seg:10}]});
  assert.deepEqual(priorizarExame(lista,tecnicas).map(v=>v.youtube_id),['o','e1','e2','visto','n']);
  const lote={pendentes:['n','sumiu','e2','e1','o'],parciais:{n:{resultados:[{}]},e2:{resultados:[]}}};
  assert.equal(ordenarPendentes(lote,lista,tecnicas),true);
  assert.deepEqual(lote.pendentes,['n','o','e1','e2','sumiu']);
  assert.equal(ordenarPendentes(lote,lista,tecnicas),false);
});

test('com vídeo do exame na fila, os pedidos do dia vão para ele',()=>{
  const agora=Date.parse('2026-01-15T20:00Z'),feita=em=>[{id:'reconferir',em:Date.parse(em)},{id:'prova-cega',em:agora}];
  assert.deepEqual(vagasDoDia(false,feita('2026-01-15T19:00Z'),3,agora),{autoria:true,comparacao:true,reconferir:3});
  assert.deepEqual([11,12,20].map(n=>vagasDoDia(false,Array.from({length:n},()=>feita('2026-01-15T19:00Z')[0]),3,agora).reconferir),[1,0,0],'oito rodadas não gastam a cota do dia só com reconferência');
  assert.deepEqual(vagasDoDia(true,[],3,agora),{autoria:false,comparacao:false,reconferir:1});
  assert.equal(vagasDoDia(true,feita('2026-01-15T09:00Z'),3,agora).reconferir,0);
  assert.equal(vagasDoDia(true,feita('2026-01-15T07:00Z'),3,agora).reconferir,1); // antes da meia-noite do Pacífico: outro dia
});

test('a fila do exame segue o plano de estudo: obrigatórias, depois bloco 1 ao 10',()=>{
  const tecnicas=[{id:'A1',bloco:1},{id:'B1',bloco:2},{id:'B2',bloco:2},{id:'J1',bloco:10},{id:'J2',bloco:10},{id:'J3',bloco:10},{id:'O1',bloco:9,obrigatoria:true}];
  const lista=[video('fim',['J1','J2','J3']),video('dois',['B1','B2']),video('um',['A1']),video('obr',['O1']),video('solto',['B1'])];
  assert.deepEqual(priorizarExame(lista,tecnicas).map(v=>v.youtube_id),['obr','um','dois','fim','solto']);
});

test('entre os do exame sem trecho, o vídeo que cobre mais técnicas por pedido vem antes',()=>{
  const tecnicas=[...['E1','E2','E3','E4','E5'].map(id=>({id,bloco:3})),{id:'O1',bloco:3,obrigatoria:true},{id:'O2',bloco:3,obrigatoria:true},{id:'N1',bloco:12}];
  const lista=[video('n',['N1']),video('o2',['O2']),video('e1',['E1']),video('longo',['E1','E2','E3'],6000),video('dupla',['E2','E3']),video('e4',['E4']),video('o',['O1']),video('e5',['E5'])];
  const publicados=new Set(['O2','E5']);
  const ordem=l=>priorizarExame(l,tecnicas,publicados).map(v=>v.youtube_id);
  assert.deepEqual(ordem(lista),['o','dupla','e1','e4','longo','o2','e5','n']);
  // Vídeo já analisado sem trecho aproveitado não conta como cobertura; nem o que saiu da fila.
  assert.equal(ordem([{...video('usado',['E1','E2','E3']),modelo:'x'},...lista])[1],'dupla');
  const lote={pendentes:['n','e4','longo']};
  ordenarPendentes(lote,lista,tecnicas,publicados);
  assert.deepEqual(lote.pendentes.at(-1),'n');
  lote.pendentes=['n','longo'];
  ordenarPendentes(lote,lista,tecnicas,publicados);
  assert.deepEqual(lote.pendentes,['longo','n']);
});

test('exame desempata por estabilidade e duração sem perder a primeira opção',()=>{
  const tecnicas=[{id:'E',bloco:2}];
  const lista=[video('a',['E'],500),video('b',['E'],80)];
  const ordem=h=>priorizarExame(lista,tecnicas,new Set(),h,100000000).map(v=>v.youtube_id);
  const falha={em:99999999,id:'b',estado:503};
  assert.deepEqual(ordem([]),['b','a']);
  assert.deepEqual(ordem([falha]),['a','b']);
  assert.deepEqual(ordem([falha,{...falha,estado:'recebido'}]),['b','a']);
  assert.deepEqual(ordem([{...falha,em:1}]),['b','a']);
});

test('restaura a última janela salva mesmo sem saldo, sem chamar a API',async t=>{
  const {dir,c}=preparar(t), v=video('1234567890a',['F01']);
  const {processar}=await import('../videos/acervo.mjs');
  const assinatura=JSON.stringify([v.vinculo,v.titulo,v.duracao_seg,janelas(v.duracao_seg,c.resumo().limites.tpm)]);
  const resultado={trechos:[],avisos:[],uso:{totalTokenCount:10}};
  const lote={pendentes:[v.youtube_id],parciais:{[v.youtube_id]:{assinatura,resultados:[resultado]}}};
  c.sincronizar(20);
  assert.ok(c.resumo().ate);
  let gravou=false;
  await processar({obter:()=>v,analisar:()=>{gravou=true;return v;}},lote,dir,()=>{},{analisar:()=>assert.fail()});
  assert.ok(gravou);
});

test('automação elimina repetição e só consolida janelas da mesma versão',async t=>{
  const {c}=preparar(t), v=video('1234567890a',['F01']);
  const {restaurarConcluidos}=await import('../videos/acervo.mjs');
  const id=v.youtube_id, cota=c.resumo();
  const lote={modelo:cota.modelo,acervo:true,pendentes:[id,id],parciais:{[id]:{
    assinatura:'antiga',resultados:[{trechos:[],avisos:[],uso:{}}]}}};
  let n=0;
  const banco={obter:()=>v,analisar:()=>n++};
  assert.equal(restaurarConcluidos(banco,lote,cota),1);
  assert.equal(n,0);
  lote.parciais[id].assinatura=JSON.stringify([v.vinculo,v.titulo,v.duracao_seg,janelas(v.duracao_seg,cota.limites.tpm)]);
  assert.equal(restaurarConcluidos(banco,lote,cota),1);
  assert.equal(restaurarConcluidos(banco,lote,cota),0);
  assert.equal(n,1);
});
