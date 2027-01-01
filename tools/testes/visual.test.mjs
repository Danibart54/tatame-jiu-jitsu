import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditar,filtrar} from '../boneco/auditor.mjs';
import {equilibrio,transicao} from '../../public/js/jogos/apoios.js';
import {posesMontadas} from '../boneco/montar.mjs';
import {pendentes} from '../boneco/confrontar.mjs';
import {triagem} from '../boneco/triagem.mjs';
const lote='S01 S02 S04 S08 S09 D05 Q11 G01 G10 F09'.split(' ');
test('lote 2 preserva contatos, ângulos e detalhes nas duas versões',()=>{
  const r=auditar(lote);
  assert.equal(r.length,83);
  assert.deepEqual(r.filter(x=>x.avisos.length),[]);
  const f=JSON.parse(readFileSync('data/boneco/focos.json'));
  for(const id of lote) assert.equal(f[id].length,r.filter(x=>x.id===id).length);
  assert.equal(filtrar(['a entra 17','b a 25 de p.pe_e','c entra 7']).length,2);
});
test('apoios, pano e transições preservam extremos e poses de origem',()=>{
  const p=posesMontadas(),a=structuredClone(p['q11-1']),b=structuredClone(p['q11-2']);
  a.panos=[{de:'voce',pontos:[[0,25,0],[60,25,0]]}];
  b.panos=[{de:'voce',pontos:[[0,25,0],[40,25,0]]}];
  const antes=JSON.stringify([a,b]),meio=transicao(a,b,0.5);
  assert.equal(transicao(a,b,0),a);assert.equal(transicao(a,b,1),b);
  assert.ok(meio.panos[0].pontos[1][1]<25);
  assert.ok(equilibrio(meio).centro.every(Number.isFinite));
  assert.equal(JSON.stringify([a,b]),antes);
});
test('a triagem ignora parecer vencido e distingue divergência, espera e vídeo ausente',()=>{
  const id=JSON.parse(readFileSync('public/data/bonecos-11.json')).sequencias.find(s=>s.origem==='ficha').tecnica_id;
  const t=JSON.parse(readFileSync('public/data/tecnicas.json')).tecnicas.find(x=>x.id===id);
  t.fontesExtras=[];
  t.videos=[{youtube_id:'abcdefghijk',recortes:[{inicio_seg:2,fim_seg:20}]}];
  const v=[{youtube_id:'abcdefghijk',disponivel:true,duracao_seg:60}];
  const [i]=pendentes([t],v);
  assert.ok(i);
  const lote={biomecanica:{[i.hash]:{id:t.id,parecer:{maos:'diverge',pes:'compativel',apoio:'compativel',direcao:'compativel',camera:'inconclusivo'}}}};
  assert.equal(triagem([t],v,lote).resumo.diverge,1);
  assert.equal(triagem([{...t,passos:['outro']}],v,lote).resumo.fila,1);
  assert.equal(triagem([t],[],lote).resumo.semTrecho,1);
});

test('lotes 3 a 8 cobrem os treze pares do exame, incluindo reação e erros', async () => {
  const { pares } = await import('../../public/js/jogos/movimento.js');
  const ids = pares.flatMap(([a,d]) => [a,d]);
  assert.equal(new Set(ids).size, 26);
  const ler = nome => JSON.parse(readFileSync('public/data/' + nome + '.json'));
  const { tecnicas } = ler('tecnicas');
  for (const [a,d,ia,id,dica] of pares) {
    assert.ok(dica.trim());
    for (const [codigo, indice] of [[a,ia],[d,id]]) {
      const t = tecnicas.find(x => x.id === codigo);
      assert.ok(t.bloco <= 10);
      const s = ler('bonecos-' + String(t.bloco).padStart(2,'0')).sequencias.find(x => x.tecnica_id === codigo);
      assert.ok(s.quadros[indice] && indice > 0 && indice < s.quadros.length - 1);
      assert.equal(s.detalhes.length, s.quadros.length + s.erro.quadros.length);
    }
  }
  const quadros = auditar(ids);
  assert.equal(auditar(ids.slice(0,10)).length, 64);
  const lote = auditar('S03,S06,S07,S11,S12,S13,S14,S15,S17,S23'.split(','));
  assert.equal(lote.length,62);
  assert.deepEqual(lote.filter(x=>x.avisos.length),[]);
  assert.deepEqual(quadros.filter(x => x.avisos.length), []);
});

test('reutilizar o trajeto mantém articulações, apoios e a troca de direção',()=>{
  const p=posesMontadas(), memoria={};
  for(const [a,b] of [['g04-1','g04-2'],['g04-2','g04-1'],['s25-1','s25-2'],['m07-1','m07-2']]){
    for(const t of [0,.1,.35,.5,.82,.25,1]){
      assert.deepEqual(transicao(p[a],p[b],t,memoria),transicao(p[a],p[b],t));
    }
  }
});

test('lotes 5 a 9 têm 50 capas do exame e 364 quadros com detalhe', async()=>{
  const {lotes}=await import('../../public/js/jogos/capas-exame.js');
  const ler=nome=>JSON.parse(readFileSync('public/data/'+nome+'.json'));
  const {tecnicas}=ler('tecnicas'), ids=new Set();
  assert.equal(lotes.length,5);
  for(const [,grupo] of lotes) {
    assert.equal(Object.keys(grupo).length,10);
    for(const [id,[n,giro,altura]] of Object.entries(grupo)){
      ids.add(id);
      const t=tecnicas.find(t=>t.id===id);
      assert.ok(t.bloco<=10);
      const banco=ler('bonecos-'+String(t.bloco).padStart(2,'0'));
      const s=banco.sequencias.find(s=>s.tecnica_id===id);
      assert.ok(banco.poses[s.quadros[n].pose] && Number.isFinite(giro) && Number.isFinite(altura));
      assert.equal(s.detalhes.length,s.quadros.length+s.erro.quadros.length);
    }
  }
  assert.equal(ids.size,50);
  for(const t of tecnicas.filter(t=>t.obrigatoria)) assert.ok(ids.has(t.id));
  const quadros=auditar([...ids]);
  assert.equal(quadros.length,364);
  assert.deepEqual(quadros.filter(x=>x.avisos.length),[]);
});
