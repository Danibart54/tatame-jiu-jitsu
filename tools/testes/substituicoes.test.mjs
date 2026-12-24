import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {curadoria} from '../videos/curadoria.mjs';
import {complementarFila,propostas,temExtras} from '../videos/substituicoes.mjs';
import {controle,gravarEstado,lerEstado} from '../videos/cota.mjs';
import {pesos} from '../videos/qualidade.mjs';
import {consumo} from '../videos/central.mjs';

test('complemento e alternativas preservam o original, usam a mesma cota e não se repetem',async t=>{
  const raiz=mkdtempSync(join(tmpdir(),'pesquisa-'));
  const dir=join(raiz,'videos');
  const ambiente=process.env;
  process.env={...ambiente,GEMINI_MODEL:'gemini-3.6-flash',GEMINI_API_KEY:'teste'};
  t.after(()=>{process.env=ambiente;rmSync(raiz,{recursive:true,force:true});});
  const youtube_id='abcdefghijk',id='G03';
  const tecnicas=[{id,nome:'Armlock',videos:[{youtube_id}]}];
  mkdirSync(join(raiz,'public/data'),{recursive:true});
  gravarEstado(join(raiz,'public/data/tecnicas.json'),{tecnicas});
  const b=curadoria(raiz);
  b.gerar();
  writeFileSync(join(raiz,'data/videos/analises.json'),'{}');
  const meta={youtube_id,disponivel:true,duracao_seg:30,titulo:'Aula'};
  b.verificar(b.listar(),[meta]);
  const cache=join(dir,'curadoria.json');
  const v=lerEstado(cache);
  Object.assign(v[youtube_id],{trechos:[],status:'revisao',modelo:'antigo'});
  gravarEstado(cache,v);
  const c=controle(dir);
  c.configurar({gratuito:true,rpd:20,rpm:5,tpm:250000});
  const agora=Date.now()+86400000;
  t.mock.method(Date,'now',()=>agora);
  let pedidos=0,buscas=0;
  const buscar=async()=>{buscas++;return ['1234567890a','1234567890b'].map(youtube_id=>({...meta,youtube_id}));};
  t.mock.method(globalThis,'fetch',async()=>{
    const nota=++pedidos===3?91:58;
    const dados={trechos:[{tecnica_id:id,inicio_seg:0,fim_seg:5,evidencia:'Simulação',confianca:'alta'}],
      qualidade:[{tecnica_id:id,justificativa:'Simulação',criterios:Object.fromEntries(Object.keys(pesos).map(k=>[k,nota]))}]};
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(dados)}]}}],usageMetadata:{totalTokenCount:200}});
  });
  const lote={pendentes:['outro'],falhas:{}};
  await complementarFila(b,lote,dir,()=>{},buscar);
  const gravado=lerEstado(join(dir,'fila.json'));
  await complementarFila(b,gravado,dir,()=>{},buscar);
  assert.equal(buscas,1);
  assert.equal(pedidos,3);
  assert.equal(controle(dir).resumo().uso.rpd,3);
  assert.equal(temExtras(b.listar(),gravado),false);
  assert.deepEqual(b.obter(youtube_id).trechos,[]);
  assert.equal(b.obter(youtube_id).complemento.trechos.length,1);
  assert.deepEqual(propostas(b.listar(),gravado).map(v=>[v.nota,v.status]),
    [[91,'Verificar critérios automáticos'],[58,'Buscar outra fonte']]);
  assert.equal(b.exportar(),0);
  assert.deepEqual(gravado.pendentes,['outro']);
});

test('histórico respeita a meia-noite do Pacífico e distingue tokens sem medição',()=>{
  const em=Date.parse('2026-12-19T08:00Z');
  assert.deepEqual(consumo([{em:em-1},{em,total:12}]),[
    {dia:'2026-12-19',pedidos:1,tokens:12,semMedicao:0},
    {dia:'2026-12-18',pedidos:1,tokens:0,semMedicao:1}]);
});

test('guias compartilham o limite de pesquisa e não publicam candidatos',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'guia-'));
  const ambiente=process.env;
  process.env={...ambiente,GEMINI_MODEL:'gemini-3.6-flash',GEMINI_API_KEY:'teste'};
  t.after(()=>{process.env=ambiente;rmSync(dir,{recursive:true,force:true});});
  const c=controle(dir);
  c.configurar({gratuito:true,rpd:20,rpm:5,tpm:250000});
  const agora=Date.now()+86400000;
  t.mock.method(Date,'now',()=>agora);
  const guias=[{id:'GU01',nome:'Guarda polvo'},{id:'ES01',nome:'Saída da montada alta'}];
  const lista=[];
  const b={listar:()=>lista,candidato:(youtube_id,id,nome)=>lista.push({youtube_id,tecnicas:[{id,nome}],oficial:false}),
    obter:id=>lista.find(v=>v.youtube_id===id),verificar:([v],[meta])=>Object.assign(v,meta)};
  const lote={pendentes:['outro'],extras:{renova:controle(dir).resumo().renova,pedidos:3,buscas:0}};
  let buscas=0;
  const buscar=async a=>{
    buscas++;
    assert.equal(a.guia,true);
    return ['abcdefghija','abcdefghijb'].map(youtube_id=>({youtube_id,disponivel:true}));
  };
  assert.ok(temExtras(lista,lote,guias));
  for(let i=0;i<2;i++) await complementarFila(b,lote,dir,()=>{},buscar,{},guias);
  assert.equal(buscas,1);
  assert.equal(lista.length,1);
  assert.deepEqual(lista[0].tecnicas,[guias[0]]);
  assert.deepEqual(lote.expansao,['abcdefghija']);
  assert.equal(c.resumo().uso.rpd,0);
});

test('a primeira vaga de expansão atende o guia antes de candidatos antigos e mantém o teto diário',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'fila-guia-'));
  const env=process.env;
  process.env={...env,GEMINI_MODEL:'gemini-3.6-flash'};
  t.after(()=>{process.env=env;rmSync(dir,{recursive:true,force:true});});
  controle(dir,()=>Date.now()-86400000).configurar({gratuito:true,rpd:20,rpm:5,tpm:250000});
  const guia={id:'GU01',nome:'Guarda polvo'};
  const antigo={youtube_id:'abcdefghij1',tecnicas:[{id:'F01',nome:'A'}],oficial:false,status:'disponivel',
    disponivel:true,duracao_seg:30,trechos:[]};
  const lista=[antigo,{...antigo,oficial:true,youtube_id:'abcdefghij3',status:'indisponivel',disponivel:false}];
  const banco={listar:()=>lista,obter:id=>lista.find(v=>v.youtube_id===id),
    candidato:(youtube_id,id,nome)=>lista.push({...antigo,youtube_id,tecnicas:[{id,nome}]}),
    verificar:([v],[meta])=>Object.assign(v,meta),analisar:v=>{v.modelo='teste';}};
  const lote={pendentes:['outro'],expansao:[antigo.youtube_id],extras:{renova:controle(dir).resumo().renova,pedidos:2,buscas:0}};
  const analisados=[];
  const equipe={analisar:async v=>{analisados.push(v.youtube_id);return {trechos:[],avisos:[],uso:{},qualidade:{}};}};
  const buscar=async alvo=>{
    assert.equal(alvo.guia,true);
    return [{youtube_id:'abcdefghij2',disponivel:true}];
  };
  await complementarFila(banco,lote,dir,()=>{},buscar,equipe,[guia]);
  assert.deepEqual(analisados,['abcdefghij2']);
  assert.equal(lote.extras.pedidos,3);
  assert.equal(lote.extras.buscas,1);
  assert.equal(antigo.modelo,undefined);
});

test('com o exame na fila, guias e trocas de fora esperam e o complemento do exame continua',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'fila-exame-'));
  const env=process.env;
  process.env={...env,GEMINI_MODEL:'gemini-3.6-flash'};
  t.after(()=>{process.env=env;rmSync(dir,{recursive:true,force:true});});
  controle(dir,()=>Date.now()-86400000).configurar({gratuito:true,rpd:20,rpm:5,tpm:250000});
  const v=(youtube_id,id,extra)=>({youtube_id,tecnicas:[{id,nome:'Técnica '+id}],oficial:false,status:'disponivel',disponivel:true,duracao_seg:30,trechos:[],...extra});
  const lista=[v('abcdefghij1','N1'),v('abcdefghij2','E1'),v('abcdefghij3','N1',{oficial:true,status:'indisponivel',disponivel:false}),v('abcdefghij4','E1',{oficial:true,status:'indisponivel',disponivel:false})];
  const banco={listar:()=>lista,obter:id=>lista.find(x=>x.youtube_id===id),candidato(){},verificar(){},analisar:x=>{x.modelo='teste';}};
  const tecnicas=[{id:'E1',bloco:2},{id:'N1',bloco:14}],guias=[{id:'GU01',nome:'Guarda polvo'}];
  const analisados=[],buscados=[];
  const equipe={analisar:async x=>{analisados.push(x.youtube_id);return {trechos:[],avisos:[],uso:{},qualidade:{}};}};
  const lote={pendentes:['outro'],expansao:['abcdefghij1','abcdefghij2'],falhas:{}};
  const rodar=foco=>complementarFila(banco,lote,dir,()=>{},async a=>{buscados.push(a.tecnica_id);return [];},equipe,guias,tecnicas,{publicados:new Set(),foco});
  await rodar(new Set(['E1']));
  assert.deepEqual([analisados,buscados],[['abcdefghij2'],['E1']]);
  await rodar(undefined);
  assert.deepEqual(analisados,['abcdefghij2','abcdefghij1']);
});
