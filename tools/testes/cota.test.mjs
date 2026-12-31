import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {controle,erroLimite,renovacao} from '../videos/cota.mjs';
import {fila} from '../videos/fila.mjs';

const limites={gratuito:true,rpm:10,tpm:100,rpd:3};
const ok=async()=>({usageMetadata:{promptTokenCount:25,totalTokenCount:45}});
function ambiente(t) {
  const dir=mkdtempSync(join(tmpdir(),'cota-tatame-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  let ms=Date.parse('2026-12-17T15:00:00Z');
  return {dir,c:controle(dir,()=>ms),avancar:n=>{ms+=n;},agora:()=>ms};
}

test('dia de cota segue meia-noite do Pacífico inclusive em dias de 23 e 25 horas',()=>{
  for (const [inicio,fim] of [['2026-03-08T08:00Z','2026-03-09T07:00Z'],['2026-11-01T07:00Z','2026-11-02T08:00Z']])
    assert.equal(renovacao(Date.parse(inicio)),Date.parse(fim));
});
test('sem plano, limites válidos ou primeiro dia completo não chama a API',async t=>{
  const {c}=ambiente(t);
  const f=t.mock.fn(ok);
  await assert.rejects(c.executar('x',50,f),/gratuito/);
  assert.throws(()=>c.configurar({...limites,gratuito:false}));
  assert.throws(()=>c.configurar({...limites,rpm:0}));
  c.configurar(limites);
  await assert.rejects(c.executar('x',50,f),/primeiro dia/);
  assert.equal(f.mock.callCount(),0);
});
test('reserva antes do envio, inclui falhas, aplica margem e conserva saldo entre processos',async t=>{
  const {dir,c,avancar,agora}=ambiente(t);
  c.configurar(limites);
  avancar(86400000);
  const outro=controle(dir,agora);
  assert.deepEqual(c.resumo().limites,{rpm:9,rpd:2,tpm:90});
  await assert.rejects(c.executar('x',91,ok),/excede/);
  await assert.rejects(c.executar('x',80,async()=>{
    assert.equal(outro.resumo().uso.tpm,80);
    await assert.rejects(outro.executar('x',20,ok),/Reserva/);
    throw Error('timeout');
  }),/timeout/);
  avancar(61000);
  await outro.executar('y',30,ok);
  assert.deepEqual(c.resumo().uso,{rpd:2,rpm:1,tpm:25,tokens:45,semMedicao:1});
  c.configurar(limites);
  await assert.rejects(c.executar('z',1,ok),/Teto/);
  avancar(86400000);
  assert.equal(c.resumo().uso.rpd,0);
});
test('429 respeita o maior prazo, persiste bloqueio diário e distingue minuto',async t=>{
  const {c,avancar,agora,dir}=ambiente(t);
  c.configurar(limites);
  avancar(86400000);
  const aviso=tipo=>erroLimite(Response.json({error:{details:[{quotaId:tipo,retryDelay:'75s'}]}},
    {status:429,headers:{'Retry-After':'90'}}),agora());
  const curto=await aviso('PerMinute');
  assert.equal(curto.ate,agora()+92000);
  const longo=await aviso('PerDay');
  assert.equal(longo.ate,renovacao(agora())+2000);
  await assert.rejects(c.executar('x',1,async()=>{throw longo;}),/429/);
  await assert.rejects(controle(dir,agora).executar('y',1,ok),/429/);
  assert.equal(c.resumo().uso.rpd,1);
});
test('fila preserva pendências e retoma automaticamente após a janela de RPM',async t=>{
  const {dir}=ambiente(t);
  let ms=Date.now()-86400000;
  const relogio=t.mock.method(Date,'now',()=>ms);
  controle(dir).configurar({...limites,rpm:1,tpm:500000});
  ms+=86400000;
  const original=process.env;
  process.env={...original,GEMINI_API_KEY:'teste'};
  t.after(()=>{process.env=original;relogio.mock.restore();});
  const saida=[];
  const banco={obter:youtube_id=>({youtube_id,disponivel:true,status:'disponivel',duracao_seg:10,tecnicas:[{id:'L01',nome:'Teste'}]}),
    analisar(v,r){saida.push(v.youtube_id);return {...r,status:'revisao'};}};
  const ids=['1234567890a','1234567890b'];
  t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{finishReason:'STOP',
    content:{parts:[{text:'{"trechos":[]}'}]}}]}));
  const a=fila(banco,dir);
  a.adicionar(ids);
  await assert.rejects(a.rodar(),/preservada/);
  assert.deepEqual(a.ler().pendentes,[ids[1]]);
  const b=fila(banco,dir,async atraso=>{ms+=atraso;});
  await b.rodar(true);
  assert.deepEqual(saida,ids);
  assert.deepEqual(b.ler().pendentes,[]);
});
test('sincronizar o contador do projeto não reduz o saldo usado nem duplica tentativas',async t=>{
  const {c,avancar}=ambiente(t);
  c.configurar({rpm:5,tpm:250000,rpd:20,gratuito:true});
  assert.deepEqual(c.resumo().limites,{rpm:4,tpm:225000,rpd:18});
  avancar(86400000);
  c.sincronizar(17);
  c.sincronizar(17);
  await c.executar('x',120000,ok);
  c.sincronizar(12);
  assert.equal(c.resumo().uso.rpd,18);
  await assert.rejects(c.executar('y',1,ok),/Teto/);
  avancar(86400000);
  assert.equal(c.resumo().uso.rpd,0);
});

test('alternativa gratuita confirmada exige dois 503 e dia completo, sem duplicar nem ampliar o orçamento',async t=>{
  const {dir,c,avancar,agora}=ambiente(t);
  const anterior=process.env;
  t.after(()=>{process.env=anterior;});
  const principal='gemini-3.6-flash',modelo='gemini-3.8-flash';
  const alternativa={modelo,gratuito:true,videoConfirmado:true,rpm:4,tpm:200000,rpd:2};
  process.env={...anterior,GEMINI_MODEL:principal,GEMINI_API_KEY:'teste',
    GEMINI_ALTERNATIVA_GRATUITA:JSON.stringify(alternativa)};
  t.mock.method(Date,'now',agora);
  c.configurar({gratuito:true,rpm:5,rpd:20,tpm:250000});
  avancar(86400000);
  const falha=async m=>{
    assert.equal(m,principal);
    throw Object.assign(Error('indisponível'),{status:503});
  };
  for(let i=0;i<3;i++) await assert.rejects(c.executar('x',50,falha,10),{status:503});
  avancar(18*3600000);
  const {analisarVideo}=await import('../videos/apis.mjs');
  const chamada=t.mock.method(globalThis,'fetch',async url=>{
    assert.ok(url.endsWith('/'+modelo+':generateContent'));
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'{"trechos":[]}'}]}}]});
  });
  const r=await analisarVideo({youtube_id:'1234567890a',disponivel:true,duracao_seg:30,
    tecnicas:[{id:'G01',nome:'teste'}]},dir);
  assert.equal(r.modelo,modelo);
  assert.equal(chamada.mock.callCount(),1);
  assert.equal(c.resumo().uso.rpd,1);
  assert.equal(c.resumo().videoSeg,60);
  await assert.rejects(c.executar('x',50,falha,10),{status:503});
  assert.equal(c.resumo().uso.rpd,2);
});

test('503 com Retry-After persiste a pausa do provedor mesmo após reinício',async t=>{
  const {dir,c,avancar,agora}=ambiente(t);
  t.mock.method(Date,'now',agora);
  c.configurar(limites);
  avancar(86400000);
  const {requisitar}=await import('../videos/apis.mjs');
  const chamada=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503,headers:{'retry-after':'7200'}}));
  const consulta=()=>requisitar('Gemini','https://example.invalid',10000);
  await assert.rejects(c.executar('x',50,consulta,10),{status:503,ate:agora()+7200000});
  avancar(3600000);
  await assert.rejects(controle(dir,agora).executar('x',50,consulta,10),/503/);
  assert.equal(chamada.mock.callCount(),1);
});

test('queda do principal chama o reserva uma vez na mesma rodada, dentro do mesmo teto',async t=>{
  const {c,avancar,agora}=ambiente(t);
  const anterior=process.env;
  t.after(()=>{process.env=anterior;});
  const principal='gemini-3.6-flash',reserva='gemini-3.8-flash';
  process.env={...anterior,GEMINI_MODEL:principal,GEMINI_ALTERNATIVA_GRATUITA:
    JSON.stringify({modelo:reserva,gratuito:true,videoConfirmado:true,rpm:5,tpm:250000,rpd:20})};
  t.mock.method(Date,'now',agora);
  c.configurar({gratuito:true,rpm:5,rpd:20,tpm:250000});
  avancar(86400000);
  let chamadas=[], cai={};
  const consulta=async m=>{ chamadas.push(m); if(cai[m]) throw Object.assign(Error('queda'),{status:cai[m]}); return {ok:m}; };
  const rodar=async()=>{ chamadas=[]; const r=await c.executar('x',50,consulta,10).catch(e=>e.status); return [r?.ok??r,...chamadas]; };
  // Primeiro uso só abre a janela de medição, que começa no dia seguinte.
  assert.deepEqual(await rodar(),[principal,principal]);
  avancar(86400000);
  cai={[principal]:503};
  assert.deepEqual(await rodar(),[reserva,principal,reserva]);
  assert.equal(c.resumo().uso.rpd,2);
  // Os dois fora do ar: uma tentativa de cada e fim, sem laço.
  avancar(6*3600000);
  cai={[principal]:503,[reserva]:504};
  assert.deepEqual(await rodar(),[504,principal,reserva]);
  // Menos de uma hora depois o reserva ainda descansa.
  avancar(120000);
  assert.deepEqual(await rodar(),[503,principal]);
  // Na rodada seguinte ele volta, e vai primeiro depois de duas quedas do principal.
  avancar(6*3600000);
  cai={[principal]:503};
  assert.deepEqual(await rodar(),[reserva,reserva]);
  // Recusa do pedido não é queda: não troca de modelo e tira o reserva por um dia.
  avancar(60001);
  cai={[principal]:503,[reserva]:400};
  avancar(3600000);
  assert.deepEqual(await rodar(),[400,principal,reserva]);
  avancar(2*3600000);
  assert.deepEqual(await rodar(),[503,principal]);
});

test('sem cota para o segundo pedido, vale a falha original e nada passa do teto',async t=>{
  const {c,avancar,agora}=ambiente(t);
  const anterior=process.env;
  t.after(()=>{process.env=anterior;});
  process.env={...anterior,GEMINI_MODEL:'gemini-3.6-flash',GEMINI_ALTERNATIVA_GRATUITA:
    JSON.stringify({modelo:'gemini-3.8-flash',gratuito:true,videoConfirmado:true,rpm:5,tpm:250000,rpd:20})};
  t.mock.method(Date,'now',agora);
  c.configurar({gratuito:true,rpm:5,rpd:2,tpm:250000});
  avancar(86400000);
  const cair=async()=>{throw Object.assign(Error('queda'),{status:503});};
  await assert.rejects(c.executar('x',50,cair,10),{status:503});
  avancar(86400000);
  await assert.rejects(c.executar('x',50,cair,10),{status:503});
  assert.equal(c.resumo().uso.rpd,1);
  assert.equal(c.resumo().limites.rpd,1);
});

test('demora além do prazo vira 504 e queda de conexão continua 503',async t=>{
  const {requisitar}=await import('../videos/apis.mjs');
  let erro=new DOMException('prazo','TimeoutError');
  t.mock.method(globalThis,'fetch',async()=>{throw erro;});
  await assert.rejects(requisitar('Gemini','https://example.invalid',10),{status:504});
  erro=new TypeError('fetch failed');
  await assert.rejects(requisitar('Gemini','https://example.invalid',10),{status:503});
});

test('duas falhas pausam a automação inteira e a retomada mantém as reservas',async t=>{
  const anterior=process.env;
  process.env={...anterior,CURADORIA_AUTONOMA:'sim',GEMINI_ALTERNATIVA_GRATUITA:''};
  t.after(()=>{process.env=anterior;});
  const {c,avancar,agora}=ambiente(t);
  c.configurar({...limites,rpd:20});
  avancar(86400000);
  const falha=async()=>{throw Object.assign(Error('temporária'),{status:503});};
  for(const id of ['prova-cega','video']) await assert.rejects(c.executar(id,10,falha));
  assert.equal(c.resumo().ate,agora()+3600000);
  await assert.rejects(c.executar('outra',10,ok),/Pausa automática/);
  assert.equal(c.resumo().uso.rpd,2);
  avancar(3600001);
  await c.executar('video',10,ok);
  assert.equal(c.resumo().ate,null);
  assert.equal(c.resumo().uso.rpd,3);
});

test('a prova cega usa a reserva confirmada depois de quedas sem repetir o pedido', async t=>{
  const anterior=process.env;
  t.after(()=>{process.env=anterior;});
  const modelo='gemini-3.8-flash';
  process.env={...anterior,GEMINI_MODEL:'gemini-3.6-flash',GEMINI_ALTERNATIVA_GRATUITA:
    JSON.stringify({modelo,gratuito:true,videoConfirmado:true,rpm:5,tpm:250000,rpd:20})};
  const {c,avancar}=ambiente(t);
  c.configurar({...limites,rpd:20});
  avancar(86400000);
  await c.executar('video',10,ok,10);
  assert.equal(c.resumo().reserva,null);
  avancar(86400000);
  const falha=async()=>{throw Object.assign(Error('queda'),{status:503});};
  await assert.rejects(c.executar('texto',10,falha));
  await assert.rejects(c.executar('texto',10,falha));
  const modelos=[];
  await assert.rejects(c.executar('prova-cega',10,async m=>{modelos.push(m);return falha();}));
  assert.deepEqual(modelos,[modelo]);
  assert.equal(c.resumo().uso.rpd,3);
  assert.equal(c.resumo().reserva,null);
});
