import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {indicadores,eficiencia} from '../videos/desempenho.mjs';
import {revisarProjeto} from '../videos/desenvolvimento.mjs';
import {coordenador,responsaveis} from '../videos/coordenador.mjs';
import {anguloProjetado,prepararCompeticao,estrategia} from '../videos/equipe-treino.mjs';
import {perfis,resumoRodadas} from '../videos/central.mjs';
import {base} from '../../public/js/nucleo/dados.js';

test('cada perfil tem uma responsabilidade e indicadores próprios',()=>{
  const nomes=perfis().map(p=>p.nome).sort();
  const metricas=indicadores(responsaveis,[],[]);
  assert.deepEqual(metricas.map(m=>m.agente).sort(),nomes);
  assert.equal(metricas.filter(m=>m.escopo==='Simulação local').length,21);
  assert.ok(metricas.every(m=>m.total===0 && m.ultima===null && m.mediaMs===null));
});

test('revisão e simulação são reproduzíveis e não registram treinos reais',t=>{
  const dir=mkdtempSync(join(tmpdir(),'desempenho-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const e=coordenador({dir,tecnicas:[]});
  const indice=base.porId;
  const relatorio=revisarProjeto();
  assert.equal(base.porId,indice);
  const sims=relatorio.filter(r=>r.entrada.escopo==='simulacao');
  assert.equal(sims.length,21);
  assert.ok(sims.every(r=>r.entrada.cenario.includes('fictício')));
  const resultados=Object.fromEntries(sims.map(s=>[s.etapa,s.resultado]));
  assert.equal(resultados.coordenarDia.cobertura,'alta');
  assert.deepEqual(resultados.descobrirPadroes.grupos[0].medias,[2,1]);
  assert.equal(resultados.estrategiaEvento.segundos,300);
  assert.equal(resultados.refeicoesDaAula.refeicoes[0].kcal,200);
  assert.ok(resultados.auditarAjuste.bloqueou);
  assert.equal(resultados.compararRevisao.depois,1);
  const defesa=resultados.diagnosticar.defesaId;
  assert.ok(defesa);
  assert.equal(resultados.planejarCombate.defesaId,defesa);
  assert.equal(resultados.identificarPadrao.padrao.n,2);
  assert.equal(resultados.planejarCombate.observar,'perda');
  assert.equal(resultados.simularCombate.recuperacoes,1);
  assert.equal(resultados.prepararCompeticao.blocos.length,4);
  assert.equal(resultados.medirProjecao.graus2D,90);
  assert.ok(resultados.personalizar.metas.some(m=>m.chave==='defesa-'+defesa));
  assert.equal(resultados.explorarLacunas.buscas,1);
  assert.ok(resultados.explorarLacunas.posicoes>0);
  assert.equal(resultados.orientarAluno.defesaId,defesa);
  assert.ok(resultados.orientarAluno.passos>0);
  assert.deepEqual(Object.keys(resultados.explorarLacunas).sort(),['buscas','pedidos','posicoes']);
  assert.deepEqual(Object.keys(resultados.orientarAluno).sort(),['defesaId','passos']);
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
  assert.equal(nova.tarefas.length,28);
  const nutricao=nova.tarefas.find(t=>t.agente==='auditor-nutricional');
  assert.equal(nutricao.etapa,'auditarNutricao');
  assert.ok(nutricao.entrada.alimentos>0 && nutricao.entrada.medidas>=nutricao.entrada.alimentos);
  assert.equal(nutricao.resultado.bloqueantes,0);
  const visual=nova.tarefas.find(t=>t.agente==='auditor-visual');
  assert.equal(visual.etapa,'auditarVisual');
  assert.ok(visual.entrada.quadros>=2000);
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

test('estratégia só usa defesa vinculada e existente',()=>{
  const golpe={id:'a'};
  const base=new Map([['a',{ligacoes:[{tipo:'defesa',id:'b'},{tipo:'ataque',id:'c'}]}],['c',{}]]);
  assert.equal(estrategia(golpe,base,'c').defesaId,null);
  base.set('b',{objetivo:'Praticar'});
  assert.equal(estrategia(golpe,base,'c').defesaId,'b');
});

test('preparação respeita a semana final e rejeita datas passadas ou impossíveis',()=>{
  const preparar=dia=>prepararCompeticao('2026-02-20',dia,{defesaId:'b'});
  assert.deepEqual(preparar('2026-03-01').blocos.map(b=>[b.inicio,b.dias]),
    [['2026-02-20',2],['2026-02-22',7]]);
  assert.throws(()=>preparar('2026-02-29'));
  assert.throws(()=>preparar('2026-02-19'));
});

test('análise 2D descarta pontos coincidentes, ausentes, ocultos ou sem escala finita',()=>{
  const a={x:1,y:0,visibilidade:1},b={...a,x:0},c={...a,x:-1};
  assert.equal(anguloProjetado(a,b,c),180);
  for(const p of [null,b,{...c,visibilidade:0.1},{...c,y:NaN}]) assert.equal(anguloProjetado(a,b,p),null);
});

test('retomada bem-sucedida não esconde falha na agenda e a central não inclui logs',()=>{
  const agora=Date.now(), data=new Date(agora).toISOString();
  const r={event:'schedule',status:'completed',conclusion:'failure',createdAt:data,updatedAt:data,logs:'privado'};
  const resumo=resumoRodadas([{...r,event:'workflow_dispatch',conclusion:'success'},r],agora);
  assert.equal(resumo.falhas,1);
  assert.ok(resumo.alerta);
  assert.ok(!JSON.stringify(resumo).includes('privado'));
  assert.match(resumoRodadas([r],agora+10*3600000).alerta,/9 h/);
  assert.equal(resumoRodadas([{...r,conclusion:'success'}],agora).alerta,'');
});
