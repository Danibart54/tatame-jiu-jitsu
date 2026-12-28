import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {aulaExame} from '../videos/substituicoes.mjs';
import {cobertura} from '../videos/saude.mjs';
import {biomecanica} from '../boneco/biomecanica.mjs';

test('perfis de origem e Codex sincronizados',()=>{
  execFileSync(process.platform==='win32'?'python':'python3',['tools/importar-agentes.py','--verificar']);
});
test('aula do exame sem duplicar pesquisa ou substituir evidência',()=>{
  const v={youtube_id:'abcdefghijk',revisao:true};
  const t={id:'F02',nome:'Teste',bloco:1,videos:[v],perguntas:[]};
  assert.equal(aulaExame([],{},[t]).tecnica_id,t.id);
  assert.equal(aulaExame([],{},[t],new Set()),undefined);
  assert.equal(aulaExame([],{pesquisas:[{tecnica_id:t.id}]},[t]),undefined);
  assert.equal(aulaExame([],{},[{...t,bloco:11}]),undefined);
  assert.deepEqual(cobertura([t]).semAula,[t.id]);
  v.recortes=[{inicio_seg:5,fim_seg:8}];
  assert.equal(aulaExame([],{},[t]),undefined);
  t.perguntas=[{youtube_id:v.youtube_id,timestamp_seg:8}];
  assert.equal(cobertura([t]).ligados,0);
  t.perguntas[0].timestamp_seg=5;
  assert.equal(cobertura([t]).ligados,1);
  t.fontesExtras=[{youtube_id:'substituto1',substitui:v.youtube_id,recortes:v.recortes}];
  assert.equal(cobertura([t]).trechos,1);
  assert.equal(cobertura([t]).ligados,0);
});
test('movimento completo inclusive erro e transições respeitam o piso',()=>{
  const r=biomecanica();
  assert.equal(new Set(r.map(x=>x.id)).size,lerCatalogo().length);
  for(const t of r) for(const m of [t.execucao,t.erro]) {
    assert.ok(m.amostras>1 && m.piso>=-8 && m.salto<=130 && !m.semApoio,t.id);
  }
});

import {lerCatalogo} from '../catalogo.mjs';
import {chutaveis,chutaveisLetras,errosRaciocinio} from '../quiz-qualidade.mjs';
import {prepararSelo,avaliar,limpar,aprovada,integrarSelo,escrever,retomar,VOLTAS} from '../videos/selo.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('oito pareceres atuais são necessários e o autor não controla IDs ou campos extras',async t=>{
  const base=JSON.parse(readFileSync('public/data/tecnicas.json'));
  // A mais longe do limite de chute: quiz novo em outra técnica muda a medida de todas, e aqui se testa a autoria.
  const servem=lerCatalogo().filter(t=>t.quiz?.entendimento).map(t=>{
    const f=base.tecnicas.find(x=>x.id===t.id);
    const ps=structuredClone(t.quiz.perguntas).map(p=>({...p,apoio:p.apoio.filter(k=>!/^[A-Z]/.test(k) || k.startsWith(f.continuacao+'.passos.')).slice(0,4)}));
    return {f,ps};
  }).filter(({f,ps})=>limpar(f,ps) && !errosRaciocinio(ps,f,new Map(base.tecnicas.map(x=>[x.id,x]))).length &&
    ps.filter(p=>p.tipo==='continuacao').every(p=>p.apoio.some(k=>k.startsWith(f.continuacao+'.'))));
  const medidas=[chutaveis,chutaveisLetras].map(m=>m(base.tecnicas,servem.map(x=>x.f.id)));
  const {f:ficha,ps}=servem.toSorted((a,b)=>Math.max(...medidas.map(m=>m.get(a.f.id).length))-Math.max(...medidas.map(m=>m.get(b.f.id).length)))[0];
  const Q1=ficha.id+'-Q1';
  ps[0].id='externo';
  ps[0].campoPrivado=true;
  const proposta=prepararSelo(ficha,ps,base.tecnicas,base.principios);
  const anterior=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='simulacao';
  t.after(()=>{ if(anterior===undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY=anterior; });
  let chamadas=0,instrucao='';
  t.mock.method(globalThis,'fetch',async (url,opcoes)=>{
    chamadas++;
    const corpo=JSON.parse(opcoes.body);
    instrucao=corpo.systemInstruction.parts[0].text;
    assert.ok(!corpo.generationConfig.maxOutputTokens); // o raciocínio conta no teto e cortaria a resposta
    const dados=JSON.parse(opcoes.body).contents[0].parts[0].text;
    assert.doesNotMatch(dados,/alternativas|correta|explicacoes/);
    assert.equal(JSON.parse(dados).proxima.id,ficha.continuacao); // sem ela, o autor inventaria a continuação
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(ps)}]}}]});
  });
  const cota={resumo:()=>({ate:null}),executar:(id,n,fn)=>fn()};
  const lote={},catalogo=[{id:ficha.id,bloco:11,quiz:{perguntas:[]}}];
  const args={...base,catalogo,cota,lote,historico:[]};
  assert.ok(await escrever(args));
  const historico=[{id:'autoria-selo',em:Date.now()}];
  assert.ok(await escrever({...args,historico}));
  assert.ok(!await escrever({...args,historico,lote:{}}));
  assert.equal(chamadas,1);
  assert.equal(lote.seloUltimo.resultado,'aguardando a prova cega');
  // Recusa: a rodada diz o motivo, sem pergunta, e o próximo pedido leva o aviso.
  const original=structuredClone(ps),outro={};
  for(const p of ps) p.raciocinio='decidir';
  assert.ok(!await escrever({...args,lote:outro}));
  assert.match(outro.seloUltimo.resultado,/^recusado · use ao menos 4 tipos/);
  assert.ok(!original.some(p=>JSON.stringify(outro).includes(p.enunciado)));
  ps.splice(0,8,...original);
  assert.ok(await escrever({...args,lote:outro}));
  assert.match(instrucao,/recusados por: use ao menos 4 tipos/);
  const caiu={};
  await assert.rejects(escrever({...args,lote:caiu,cota:{...cota,executar:async()=>{ throw Error('503'); }}}));
  assert.equal(caiu.seloUltimo.resultado,'o Gemini não respondeu');
  assert.ok(proposta);
  assert.equal(proposta.perguntas[0].id,Q1);
  const solta=structuredClone(ps);
  for(const p of solta) if(p.tipo==='continuacao') p.apoio=['passos.0'];
  assert.equal(prepararSelo(ficha,solta,base.tecnicas,base.principios),null);
  assert.match(avaliar(ficha,solta,base.tecnicas,base.principios).motivo,/continuação/);
  assert.equal(limpar(ficha,[{...ps[0],apoio:['Z99.passos.0']},...ps.slice(1)]),null);
  assert.ok(!('campoPrivado' in proposta.perguntas[0]));
  assert.equal(limpar(ficha,[{...ps[0],enunciado:'<texto>'},...ps.slice(1)]),null);
  const reg=Object.fromEntries(proposta.itens.map(({p,versao})=>[p.id,{versao,estado:'confere'}]));
  assert.ok(aprovada(proposta,reg));
  for(const r of [undefined,{...reg[Q1],estado:'ambigua'},{estado:'confere',versao:'antiga'}])
    assert.ok(!aprovada(proposta,{...reg,[Q1]:r}));
  const raiz=mkdtempSync(join(tmpdir(),'selo-'));
  t.after(()=>rmSync(raiz,{recursive:true,force:true}));
  mkdirSync(join(raiz,'data/tecnicas'),{recursive:true});
  const arq=join(raiz,'data/tecnicas/bloco-11.json');
  writeFileSync(arq,JSON.stringify([{id:ficha.id,quiz:{}}]));
  assert.equal(integrarSelo(raiz,proposta,reg),false);
  proposta.t={...ficha,bloco:11};
  assert.equal(integrarSelo(raiz,proposta,reg),true);
  assert.equal(integrarSelo(raiz,proposta,reg),false);
  assert.equal(JSON.parse(readFileSync(arq))[0].quiz.perguntas.length,8);
});

import {pendentes,pedido,filtrar,confrontar} from '../boneco/confrontar.mjs';
test('comparação visual inclui só a janela aprovada e invalida o parecer se a pose mudar',()=>{
  const b=JSON.parse(readFileSync('public/data/bonecos-11.json'));
  const id=b.sequencias.find(s=>s.origem==='ficha').tecnica_id;
  const v={youtube_id:'abcdefghijk',duracao_seg:50,disponivel:true};
  const t={id,bloco:11,passos:['teste'],videos:[{youtube_id:v.youtube_id,recortes:[{inicio_seg:10,fim_seg:30}]}]};
  assert.equal(pendentes([t],[{...v,disponivel:false}]).length,0);
  const [item]=pendentes([t],[v]);
  const [video,desenho]=pedido(item).contents[0].parts;
  assert.deepEqual(video.videoMetadata,{startOffset:'10s',endOffset:'30s'});
  assert.equal(desenho.inlineData.mimeType,'image/png');
  assert.ok(desenho.inlineData.data.startsWith('iVBOR'));
  const reg={[item.hash]:true};
  assert.equal(pendentes([t],[v],reg).length,0);
  assert.equal(pendentes([{...t,passos:['alterado']}],[v],reg).length,1);
  assert.equal(filtrar({pes:'compativel'}),null);
  const parecer={pes:'compativel',maos:'diverge',apoio:'inconclusivo',direcao:'compativel',camera:'compativel'};
  assert.deepEqual(filtrar({...parecer,bruto:'ignorar'}),parecer);
});

test('quiz aprovado que não chega à main sai da vez em vez de travar as rodadas',()=>{
  const lote={seloPendente:{id:'GM01',parecer:{}}};
  for(let i=0;i<VOLTAS;i++) assert.equal(retomar(lote),true);
  assert.equal(retomar(lote),false);
  assert.equal(lote.seloPendente,undefined);
  const esperando={seloPendente:{id:'GM01'}}; // ainda sem parecer: espera a prova cega, sem prazo
  assert.equal(retomar(esperando),false);
  assert.ok(esperando.seloPendente);
});

test('trecho com resposta ilegível cede a vez e sai da fila na terceira',async t=>{
  const seq=JSON.parse(readFileSync('public/data/bonecos-11.json')).sequencias.filter(s=>s.origem==='ficha').slice(0,2);
  const lista=[{youtube_id:'abcdefghijk',duracao_seg:50,disponivel:true}];
  const tecnicas=seq.map(s=>({id:s.tecnica_id,nome:'Teste',bloco:11,passos:['a','b','c','d','e','f'],
    videos:[{youtube_id:'abcdefghijk',recortes:[{inicio_seg:10,fim_seg:30}]}]}));
  const anterior=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='simulacao';
  t.after(()=>{ if(anterior===undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY=anterior; });
  const lote={},[ruim,bom]=pendentes(tecnicas,lista).map(i=>i.hash);
  let texto='ilegível',pedidos=0;
  const args={tecnicas,lista,lote,historico:[],cota:{executar:async()=>{pedidos++;return {candidates:[{finishReason:'STOP',content:{parts:[{text:texto}]}}]};}}};
  await confrontar(args);
  assert.equal(lote.biomecanicaFalhas[ruim],1);
  texto=JSON.stringify({maos:'compativel',pes:'compativel',apoio:'compativel',direcao:'compativel',camera:'compativel'});
  await confrontar(args);
  assert.deepEqual(Object.keys(lote.biomecanica),[bom]);
  texto='ilegível';
  for(let i=0;i<4;i++) await confrontar(args);
  assert.equal(pedidos,4); // 3 do trecho ruim e 1 do bom: depois disso, nenhum pedido a mais
});
