import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {indicadores,eficiencia} from './desempenho.mjs';
import {revisarProjeto} from './desenvolvimento.mjs';
import {coordenador,responsaveis} from './coordenador.mjs';
import {perfis} from './central.mjs';

test('cada perfil tem uma responsabilidade, inclusive os sete incorporados nas fases 3 a 5',()=>{
  const nomes=perfis().map(p=>p.nome).sort();
  const metricas=indicadores(responsaveis,[],[]);
  assert.equal(metricas.length,15);
  assert.deepEqual(metricas.map(m=>m.agente).sort(),nomes);
  assert.equal(metricas.filter(m=>m.escopo==='Simulação local').length,3);
  assert.ok(metricas.every(m=>m.total===0 && m.ultima===null && m.mediaMs===null));
});

test('revisão e simulação são reproduzíveis e não registram treinos reais',t=>{
  const dir=mkdtempSync(join(tmpdir(),'desempenho-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const e=coordenador({dir,tecnicas:[]});
  const relatorio=revisarProjeto();
  const sims=relatorio.filter(r=>r.entrada.escopo==='simulacao');
  assert.equal(sims.length,3);
  assert.ok(sims.every(r=>r.entrada.cenario.includes('fictício')));
  assert.ok(sims.find(r=>r.etapa==='diagnosticar').resultado.defesaId);
  assert.ok(!JSON.stringify(sims).includes('"treinos"'));
  assert.throws(()=>e.registrarProjeto(relatorio.slice(1)));
  assert.throws(()=>e.registrarProjeto([...relatorio.slice(1),relatorio[1]]));
  assert.equal(e.tarefas.length,0);
  e.registrarProjeto(relatorio);
  e.otimizar([],[]);
  assert.equal(e.salvar(),true);
  const nova=coordenador({dir,tecnicas:[]});
  nova.registrarProjeto(revisarProjeto());
  nova.otimizar([],[]);
  assert.equal(nova.salvar(),false);
  assert.equal(nova.tarefas.length,7);
  assert.ok(nova.tarefas.every(t=>t.tentativas===1 && t.duracaoMs>=0));
});

test('indicadores não duplicam tokens e reservam a média para medições completas',()=>{
  const reservas=[{id:'a',total:50},{id:'a',total:10},{id:'b'}];
  const lista=[{youtube_id:'a',status:'aprovado'},{youtube_id:'c',status:'aprovado'}];
  const tarefas=['concluida','falha','pausada','incerta'].map((estado,i)=>({
    agente:'analista-video',estado,inicio:1,fim:10,tentativas:i?1:2,duracaoMs:5,resultado:{tokens:50}
  }));
  const linhas=indicadores(responsaveis,tarefas,reservas);
  assert.equal(linhas.reduce((n,i)=>n+i.tokens,0),60);
  const m=linhas.find(i=>i.agente==='analista-video');
  assert.deepEqual([m.total,m.falhas,m.pausadas,m.incertas,m.repeticoes,m.semMedicao],[4,1,1,1,1,1]);
  assert.equal(m.mediaMs,5);
  assert.equal(eficiencia(reservas,lista,tarefas).tokensPorAprovado,null);
  assert.equal(eficiencia(reservas.slice(0,2),lista,tarefas).tokensPorAprovado,60);
  assert.equal(eficiencia([],[],[]).tokensPorAprovado,null);
});
