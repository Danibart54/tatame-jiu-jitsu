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
  assert.equal(new Set(r.map(x=>x.id)).size,300);
  for(const t of r) for(const m of [t.execucao,t.erro]) {
    assert.ok(m.amostras>1 && m.piso>=-8 && m.salto<=130 && !m.semApoio,t.id);
  }
});

import {lerCatalogo} from '../catalogo.mjs';
import {prepararSelo,limpar,aprovada,integrarSelo,escrever} from '../videos/selo.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('oito pareceres atuais são necessários e o autor não controla IDs ou campos extras',async t=>{
  const base=JSON.parse(readFileSync('public/data/tecnicas.json'));
  const ficha=base.tecnicas.find(t=>t.id==='F01');
  const ps=lerCatalogo().find(t=>t.id===ficha.id).quiz.perguntas;
  for(const p of ps) p.apoio=p.apoio.filter(k=>!/^[A-Z]/.test(k));
  ps[0].id='externo';
  ps[0].campoPrivado=true;
  const proposta=prepararSelo(ficha,ps,base.tecnicas,base.principios);
  const anterior=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='simulacao';
  t.after(()=>{ if(anterior===undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY=anterior; });
  let chamadas=0;
  t.mock.method(globalThis,'fetch',async (url,opcoes)=>{
    chamadas++;
    const dados=JSON.parse(opcoes.body).contents[0].parts[0].text;
    assert.doesNotMatch(dados,/alternativas|correta|explicacoes/);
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
  assert.ok(proposta);
  assert.equal(proposta.perguntas[0].id,'F01-Q1');
  assert.ok(!('campoPrivado' in proposta.perguntas[0]));
  assert.equal(limpar(ficha,[{...ps[0],enunciado:'<texto>'},...ps.slice(1)]),null);
  const reg=Object.fromEntries(proposta.itens.map(({p,versao})=>[p.id,{versao,estado:'confere'}]));
  assert.ok(aprovada(proposta,reg));
  for(const r of [undefined,{...reg['F01-Q1'],estado:'ambigua'},{estado:'confere',versao:'antiga'}])
    assert.ok(!aprovada(proposta,{...reg,'F01-Q1':r}));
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

import {pendentes,pedido,filtrar} from '../boneco/confrontar.mjs';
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
