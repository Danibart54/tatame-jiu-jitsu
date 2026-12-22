import test from 'node:test';
import assert from 'node:assert/strict';
import {prepararAuditoria,lerAuditoria} from '../videos/auditoria.mjs';
import {errosRevisoes,revisoesVideo} from '../videos/evidencia.mjs';
import {vinculos} from '../videos/vinculos.mjs';

function cenario(quantidade=1) {
  const videos=Array.from({length:quantidade},(_,i)=>({youtube_id:'abcdefghij'+i}));
  const p={tipo:'detalhe',enunciado:'Onde o atleta apoia a mão?',alternativas:['Punho','Manga','Gola','Faixa'],correta:0};
  const ficha={id:'L01',perguntas:[p,{...p,id:'L01-Q2',enunciado:'Qual o controle demonstrado?'}],videos};
  const analises={};
  const lista=videos.map(({youtube_id},i)=>{
    const pedido={systemInstruction:{parts:[]},contents:[{parts:[]}],generationConfig:{responseSchema:{properties:{},required:[]}}};
    const perguntas=prepararAuditoria(pedido,youtube_id,[ficha],0,60,[ficha]);
    const trecho={tecnica_id:ficha.id,inicio_seg:i,fim_seg:i+12,confianca:'alta',evidencia:'Controle do punho.'};
    const revisado='2026-01-01T00:00:00.000Z';
    const r={status:'confirmada',inicio_seg:i,motivo:'Gesto de controle visível.',pergunta:0};
    const auditoria=lerAuditoria([r,r,{...r,pergunta:1}],perguntas,[trecho]);
    analises[youtube_id]={revisado,status:'aprovado',trechos:[{...trecho}]};
    return {youtube_id,tecnicas:[{id:ficha.id}],oficial:true,disponivel:true,duracao_seg:60,
      status:'aprovado',revisado,trechos:[trecho],auditoria,qualidade:{L01:{nota:90,criterios:{seguranca:95,compatibilidade:90}}}};
  });
  return {ficha,lista,analises,gerar:()=>vinculos([ficha],lista,analises)};
}

test('propõe no máximo duas fontes por pergunta, preserva chaves e não exporta as notas',()=>{
  const {gerar,analises,ficha}=cenario(2);
  const {propostas,pendentes,resumo}=gerar();
  assert.equal(pendentes.length,0);
  assert.equal(resumo.prontas,2);
  assert.equal(propostas.length,1);
  const t={...ficha,...propostas[0]};
  assert.deepEqual(Object.keys(t.revisoes_quiz),['L01#0','L01-Q2']);
  assert.deepEqual(t.revisoes_quiz['L01#0'],ficha.videos.map((v,i)=>({...v,timestamp_seg:i,enunciado:t.perguntas[0].enunciado})));
  assert.deepEqual(errosRevisoes(t,t.perguntas,analises),[]);
  assert.deepEqual(revisoesVideo(t.perguntas[1],t,analises,1).map(x=>x.fim_seg),[12,13]);
  assert.equal(cenario(3).gerar().propostas.length,0);
});

test('aguarda a aprovação e a mesma evidência versionada, sem intervalos sobrepostos',()=>{
  for(const alterar of [
    (v,a)=>{v.status='revisao';},
    (v,a)=>{v.status='analisado';},
    (v,a)=>{a.status='rejeitado';},
    (v,a)=>{a.revisado='outra revisão';},
    (v,a)=>{a.trechos[0].evidencia='Outra descrição';},
    (v,a)=>{a.trechos.push({...a.trechos[0],fim_seg:7});},
  ]) {
    const {gerar,lista:[v],analises}=cenario();
    alterar(v,analises[v.youtube_id]);
    const d=gerar();
    assert.equal(d.propostas.length,0);
    assert.equal(d.pendentes.length,2);
  }
});

test('ignora conflito, resposta alterada, falta de qualidade, candidato e vínculo já publicado',()=>{
  const {gerar,lista:[v],ficha}=cenario();
  v.auditoria[1].status='contraditoria';
  assert.equal(gerar().resumo.contraditorias,1);
  assert.equal(gerar().resumo.prontas,1);
  ficha.perguntas[1].correta=2;
  assert.equal(gerar().resumo.prontas,0);
  assert.equal(gerar().resumo.pendentes,0);
  for(const alterar of [
    (v,t)=>{v.qualidade.L01.criterios.seguranca=80;},
    (v,t)=>{v.qualidade={};},
    (v,t)=>{v.oficial=false;},
    (v,t)=>{v.disponivel=false;},
    (v,t)=>{v.trechos[0].fim_seg++;},
    (v,t)=>{t.perguntas.forEach(q=>q.revisoes_video=[{}]);},
  ]) {
    const c=cenario();
    alterar(c.lista[0],c.ficha);
    assert.equal(c.gerar().resumo.prontas,0);
    assert.equal(c.gerar().resumo.pendentes,0);
  }
});
