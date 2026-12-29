import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base } from '../../public/js/nucleo/dados.js';
import { treinarDefesas } from '../../public/js/nucleo/estado.js';
import { cenas, prova } from '../../public/js/jogos/simulado-3d.js';

const ler = nome=>JSON.parse(readFileSync('public/data/'+nome+'.json'));
base.porId = new Map(ler('tecnicas').tecnicas.map(t=>[t.id,t]));

test('cada cena usa quadro de exame e três alternativas distintas',()=>{
  for (const [id,n,,pergunta,a,b,c,motivo] of cenas) {
    assert.ok(base.porId.get(id).bloco<=10 && pergunta && motivo);
    assert.equal(new Set([a,b,c]).size,3);
    const banco = ler('bonecos-'+String(base.porId.get(id).bloco).padStart(2,'0'));
    const seq = banco.sequencias.find(x=>x.tecnica_id===id);
    assert.ok(banco.poses[seq.quadros[n].pose]);
  }
  for(let i=0;i<20;i++){
    const p=prova();
    assert.equal(new Set(p.map(c=>c[0])).size,5);
    assert.equal(new Set(p.map(c=>c[2])).size,3);
  }
});

test('defesas usam o mês móvel e priorizam frequência e depois recência',()=>{
  const treino = (data,...ids)=>({data,placar:{sofri:ids.map(tecnicaId=>({tecnicaId,resultado:'finalizacao'}))}});
  const registros=[
    treino('2026-01-01','L01','L01'),
    treino('2026-01-02','G02','G02'),
    treino('2026-01-30','L01','sem-id'),
    treino('2026-01-31','G05'),
    treino('2026-02-01','L01','L01'),
    {data:'2026-01-31',placar:{eu:[{resultado:'finalizacao',tecnicaId:'G05'}],sofri:[{resultado:'raspagem',tecnicaId:'L01'}]}}
  ];
  const r=treinarDefesas(registros,'2026-01-31');
  assert.deepEqual(r.map(x=>[x.id,x.vezes,x.defesas]),[['G02',2,['S15']],['G05',1,['S17','S18']],['L01',1,['S23']]]);
  assert.deepEqual(treinarDefesas([],'2026-01-31'),[]);
});
