import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditar,prepararAuditoria,lerAuditoria} from '../videos/auditoria.mjs';

const youtube_id='1234567890a';
const q={tipo:'detalhe',enunciado:'Onde vai a mão?',alternativas:['No punho','Na manga'],correta:0};
const t={id:'L01',videos:[{youtube_id}],perguntas:[q]};
const trecho={tecnica_id:t.id,inicio_seg:2,fim_seg:15,evidencia:'Segura o punho.',confianca:'alta'};
const r={pergunta:0,inicio_seg:2,status:'confirmada',motivo:'A mão segura o punho.'};
function preparar(ficha=t) {
  const pedido={systemInstruction:{parts:[]},contents:[{parts:[]}],generationConfig:{responseSchema:{properties:{},required:[]}}};
  const perguntas=prepararAuditoria(pedido,youtube_id,[{id:t.id}],0,60,[ficha]);
  return {pedido,perguntas};
}
function video(ficha=t,fonte=trecho,comparacoes=[r]) {
  const {perguntas}=preparar(ficha);
  return {youtube_id,tecnicas:[{id:t.id}],status:'aprovado',duracao_seg:60,trechos:[fonte],
    auditoria:lerAuditoria(comparacoes,perguntas,[fonte])};
}
const avaliar=(v,ficha=t)=>auditar([ficha],[v])[0];

test('audita a base inteira sem deduzir apoio por título, associação ou ausência de ID',()=>{
  const {tecnicas}=JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  const itens=auditar(tecnicas,[]);
  assert.equal(itens.length,tecnicas.reduce((n,t)=>n+(t.perguntas?.length??0),0));
  assert.ok(itens.every(i=>i.pergunta_id && ['geral','sem_evidencia'].includes(i.status)));
  assert.equal(avaliar({...video(),auditoria:[]}).status,'sem_evidencia');
  assert.deepEqual(auditar([{id:'L01'}],[]),[]);
});

test('usa só a resposta correta, preserva o vínculo temporal inclusive em questões conceituais',()=>{
  const geral={...q,tipo:'objetivo'};
  const ligada={...geral,youtube_id,timestamp_seg:2};
  const ficha={...t,perguntas:[geral,ligada,{...ligada,timestamp_seg:15},{...ligada,youtube_id:'1234567890b'}]};
  const {pedido,perguntas}=preparar(ficha);
  assert.equal(perguntas.length,2);
  assert.ok(!JSON.stringify(pedido).includes('Na manga'));
  const v=video(ficha,trecho,[r,{...r,pergunta:1}]);
  assert.deepEqual(auditar([ficha],[v]).map(i=>i.status),['geral','confirmada','sem_evidencia','sem_evidencia']);
});

test('invalida mudança de técnica, fonte, segundo, evidência, versão do gabarito ou rejeição',()=>{
  const v=video();
  for(const patch of [{tecnicas:[]},{youtube_id:'1234567890b'},{trechos:[{...trecho,evidencia:'Mudou'}]},
    {status:'rejeitado'},{disponivel:false},{oficial:false},{duracao_seg:14}])
    assert.equal(avaliar({...v,...patch}).status,'sem_evidencia');
  assert.equal(avaliar(v,{...t,perguntas:[{...q,correta:1}]}).status,'sem_evidencia');
  for(const patch of [{pergunta:1},{motivo:' '},{status:'aprovada'},{inicio_seg:4}])
    assert.equal(avaliar(video(t,trecho,[{...r,...patch}])).status,'sem_evidencia');
  for(const patch of [{tecnica_id:'L02'},{fim_seg:33},{evidencia:''}])
    assert.equal(avaliar(video(t,{...trecho,...patch})).status,'sem_evidencia');
});

test('diferencia divergência explícita, parecer parcial, rascunho e conflito sem aprovar automaticamente',()=>{
  const negativa={...r,status:'contraditoria',motivo:'A mão segura a manga.'};
  const v=video(t,trecho,[negativa]);
  assert.equal(avaliar(v).status,'contraditoria');
  assert.equal(avaliar(video(t,trecho,[{...r,status:'parcial'}])).status,'parcial');
  assert.equal(avaliar(video(t,{...trecho,confianca:'media'})).status,'parcial');
  assert.equal(avaliar({...v,status:'analisado'}).sugestao,'contraditoria');
  assert.equal(avaliar({...v,status:'revisao'}).status,'parcial');
  assert.equal(avaliar({...v,trechos:[],complemento:{trechos:[trecho]}}).status,'parcial');
  assert.equal(avaliar(video(t,trecho,[r,negativa])).status,'parcial');
});

test('Gemini avalia o gabarito junto ao vídeo e o controle inclui a auditoria em uma só reserva',async test=>{
  const {analisarVideo}=await import('../videos/apis.mjs');
  const {controle}=await import('../videos/cota.mjs');
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const dir=mkdtempSync(join(tmpdir(),'auditoria-'));
  const env=process.env;
  process.env={...env,GEMINI_API_KEY:'simulada',GEMINI_MODEL:'gemini-3.6-flash'};
  test.after(()=>{process.env=env;rmSync(dir,{recursive:true,force:true});});
  controle(dir,()=>Date.now()-86400000*2).configurar({rpm:5,tpm:250000,rpd:20,gratuito:true});
  const {tecnicas}=JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  const ficha=tecnicas.find(t=>t.videos?.length && t.perguntas?.some(q=>['detalhe','situacao'].includes(q.tipo) && !q.youtube_id));
  const id=ficha.videos[0].youtube_id;
  const mock=test.mock.method(globalThis,'fetch',async(_url,{body})=>{
    const {contents}=JSON.parse(body);
    const {perguntas}=JSON.parse(contents[0].parts.at(-1).text);
    assert.equal(perguntas[0][1],ficha.id);
    const text=JSON.stringify({trechos:[{...trecho,tecnica_id:ficha.id}],auditoria:[r]});
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
  });
  const v={youtube_id:id,tecnicas:[{id:ficha.id,nome:ficha.nome}],disponivel:true,duracao_seg:60};
  const resultado=await analisarVideo(v,dir);
  assert.equal(mock.mock.callCount(),1);
  assert.equal(controle(dir).resumo().uso.rpd,1);
  const linhas=auditar([ficha],[{...v,...resultado,status:'aprovado'}]);
  assert.equal(linhas.filter(x=>x.status==='confirmada').length,1);
});
