import {test} from 'node:test';
import assert from 'node:assert/strict';
import {alvos,pesquisar} from '../videos/pesquisador.mjs';

const video = n => String(n).padStart(11,'0');
const canal = n => 'UC'+String(n).padStart(22,'0');
const alvo = {youtube_id:video(1),tecnica_id:'G01',nome:'Triângulo da guarda'};
const base = {youtube_id:alvo.youtube_id,oficial:true,status:'revisao',tecnicas:[
  {id:'G01',nome:alvo.nome}, {id:'G02',nome:'Arm-lock'}, {id:'G03',nome:'Omoplata'}
],trechos:[{tecnica_id:'G01'},{tecnica_id:'G02'}],qualidade:{G01:{nota:69},G02:{nota:70}}};

test('alvos são vínculos únicos, inclusive ausência de trecho, rejeição ou indisponibilidade',()=>{
  const lista = [base, base, {...base,oficial:false,youtube_id:video(2)},
    {...base,tecnicas:base.tecnicas.slice(0,1),youtube_id:video(3),status:'indisponivel'},
    {...base,tecnicas:base.tecnicas.slice(1,2),youtube_id:video(4),status:'rejeitado'},
    {...base,trechos:[],qualidade:{},status:'candidato',disponivel:false,youtube_id:video(5)},
    {...base,qualidade:{},trechos:base.tecnicas.map(t=>({tecnica_id:t.id})),youtube_id:video(6)}];
  const itens = alvos(lista);
  assert.deepEqual(itens.map(x=>[x.youtube_id,x.tecnica_id]),[
    [video(1),'G01'],[video(1),'G03'],[video(3),'G01'],[video(4),'G02']
  ]);
  assert.match(itens[0].motivo,/70/);
  assert.match(itens[1].motivo,/trecho/);
  assert.deepEqual(alvos([{...base,qualidade:{},complemento:{trechos:[{tecnica_id:'G03'}]}}]),[]);
});

function simular(t, fn) {
  const original = process.env;
  process.env = {...original, YOUTUBE_API_KEY:'chave_simulada', YOUTUBE_CANAIS_CONFIAVEIS:canal(5)};
  t.after(()=>{process.env=original;});
  return t.mock.method(globalThis,'fetch',fn);
}

test('uma pesquisa e uma verificação de incorporação, sem repetir vídeos ou confiar em homônimos',async t=>{
  const chamadas = simular(t, async url=>{
    assert.equal(url.hostname,'www.googleapis.com');
    if(url.pathname.endsWith('/search')) {
      assert.equal(url.searchParams.get('videoEmbeddable'),'true');
      assert.ok(url.searchParams.get('q').includes(alvo.nome));
      const items=[1,2,3,4,5,5,6,7,8,9].map(n=>({
        id:{videoId:video(n)},snippet:{liveBroadcastContent:n===8?'live':'none'}
      }));
      return Response.json({items:[...items,{id:{videoId:'inválido'}}]});
    }
    assert.ok(url.pathname.endsWith('/videos'));
    assert.deepEqual(url.searchParams.get('id').split(','),[3,4,5,6,7,9].map(video));
    const items=[3,4,5,6,7,9].map(n=>({
      id:video(n),snippet:{title:'Aula '+n,channelTitle:'Mesmo nome',channelId:canal(n),
        defaultAudioLanguage:n===5?'en':'pt-BR'},
      status:{privacyStatus:'public',uploadStatus:'processed',embeddable:n!==4},
      contentDetails:{duration:'PT2M',regionRestriction:n===7?{blocked:['BR']}:{}}
    }));
    return Response.json({items});
  });
  const r=await pesquisar(alvo,[{youtube_id:video(2),status:'aprovado',canal_id:canal(6)}]);
  assert.equal(chamadas.mock.callCount(),2);
  assert.deepEqual(r.map(v=>v.youtube_id),[6,5,3].map(video));
  assert.deepEqual(r.map(v=>v.confiavel),[true,true,false]);
  assert.ok(r.every(v=>v.disponivel && v.url_fonte.endsWith(v.youtube_id)));
  assert.ok(!JSON.stringify(r).includes('chave_simulada'));
});

test('pesquisa vazia não gasta verificação e falha de cota não é ausência de alternativa',async t=>{
  let vazio=true;
  const chamadas=simular(t,async()=>vazio?Response.json({items:[]}):new Response('chave_simulada',{status:403}));
  assert.deepEqual(await pesquisar(alvo,[]),[]);
  vazio=false;
  await assert.rejects(pesquisar(alvo,[]),e=>e.status===403 && !e.message.includes('chave_simulada'));
  await assert.rejects(pesquisar({...alvo,nome:''},[]),/nome/);
  assert.equal(chamadas.mock.callCount(),2);
});

test('busca específica em português exige idioma identificado e aceita pt-BR',async t=>{
  simular(t,async url=>{
    assert.match(url.searchParams.get('q'),/em português/);
    return Response.json({items:[5,6,7].map(n=>({id:{videoId:video(n)}}))});
  });
  const r=await pesquisar({...alvo,portugues:true},[],async ids=>ids.map((youtube_id,i)=>({
    youtube_id,disponivel:true,idioma:['en','pt-BR',''][i],canal_id:canal(5+i)
  })));
  assert.deepEqual(r.map(v=>v.youtube_id),[video(6)]);
});
