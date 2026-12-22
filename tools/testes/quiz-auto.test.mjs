import test from 'node:test';
import assert from 'node:assert/strict';
import {gerarQuizAutomatico} from '../videos/quiz-auto.mjs';
import {aplicarQuizAutomatico} from '../videos/evidencia.mjs';
import {prepararAuditoria,lerAuditoria} from '../videos/auditoria.mjs';

function caso() {
  const youtube_id='abcdefghijk',id='F01';
  const p={id:'F01-Q2',tipo:'detalhe',enunciado:'Como o atleta mantém a base?',
    alternativas:['Apoia o pé','Segura a manga','Levanta o quadril','Afasta os joelhos'],
    correta:0,explicacoes:['O apoio distribui o peso.','A manga está livre.','O quadril continua baixo.','As pernas ficam próximas.']};
  p.explicacao=p.explicacoes[0];
  const t={id,perguntas:[p],videos:[{youtube_id}]};
  const trecho={tecnica_id:id,inicio_seg:70,fim_seg:100,confianca:'alta',evidencia:'Evidência não exportável'};
  const avaliadoEm='2026-01-14T01:00:00Z';
  const a={origem:'automatica',revisado:avaliadoEm,status:'aprovado',trechos:[{...trecho}]};
  const analises={[youtube_id]:a};
  const auditar=()=>prepararAuditoria({contents:[{parts:[]}],systemInstruction:{parts:[]},
    generationConfig:{responseSchema:{required:[],properties:{}}}},youtube_id,[t],0,105,[t]);
  const auditoria=lerAuditoria([{pergunta:0,inicio_seg:70,status:'confirmada',motivo:'Motivo privado'}],auditar(),[trecho]);
  const v={youtube_id,avaliadoEm,disponivel:true,oficial:true,tecnicas:[{id}],trechos:[trecho],status:'analisado',
    auditoria,duracao_seg:105,qualidade:{F01:{nota:85,criterios:{seguranca:85,compatibilidade:85}}}};
  const gerar=()=>gerarQuizAutomatico([t],[v],analises);
  return {t,v,a,p,auditar,gerar,aplicar:json=>aplicarQuizAutomatico(t,t.perguntas,analises,json)};
}

test('de uma comparação completa gera vínculo e momento sem copiar dados privados ou perder a pergunta geral',()=>{
  const {t,p,auditar,gerar,aplicar}=caso();
  const antes=structuredClone(p);
  const json=gerar();
  assert.equal(json.F01.length,1);
  assert.equal(json.F01[0].momento,true);
  assert.doesNotMatch(JSON.stringify(json),/privado|exportável|alternativas|enunciado|qualidade/);
  aplicar(json);
  const [geral,video]=t.perguntas;
  assert.deepEqual(geral,{...antes,revisoes_video:video.revisoes_video});
  assert.equal(video.origem_quiz,p.id);
  assert.equal(video.tipo,'momento_video');
  assert.match(video.enunciado,/1:10/);
  assert.deepEqual(video.alternativas,antes.alternativas);
  assert.equal(video.revisoes_video[0].fim_seg,100);
  assert.doesNotMatch(JSON.stringify(video),/privado|exportável/);
  assert.equal(auditar().length,1);
  assert.deepEqual(gerar(),json);
  aplicar(json);
  assert.equal(t.perguntas.length,2);
});

test('não deriva pergunta de simples semelhança, trecho ambíguo, rejeição, conflito ou mudança na fonte',()=>{
  for(const mudar of [
    ({v})=>v.status='rejeitado', ({v})=>v.avisos=['alerta'], ({v})=>v.avaliadoEm='outra versão',
    ({v})=>v.oficial=false, ({v})=>v.disponivel=false, ({v})=>v.qualidade.F01.criterios.seguranca=84,
    ({v})=>v.auditoria=[], ({v})=>v.auditoria.push({...v.auditoria[0],status:'contraditoria'}),
    ({a})=>a.status='rejeitado', ({a})=>a.trechos[0].evidencia='outra evidência',
    ({a})=>a.trechos.push({...a.trechos[0],inicio_seg:95}), ({p})=>p.correta=2,
    ({p})=>p.revisao_professor=true, ({t})=>t.videos=[],
  ]) {
    const c=caso();
    mudar(c);
    assert.deepEqual(c.gerar(),{},String(mudar));
  }
});

test('gerador descarta artefato antigo e não injeta texto do lote nem substitui recorte autoral',()=>{
  for(const mudar of [
    ({t})=>t.videos=[], ({p})=>p.alternativas.reverse(), ({a})=>a.revisado='revisão posterior',
    ({a})=>a.trechos[0].fim_seg--, ({p})=>p.revisoes_video=[{inicio_seg:10}]
  ]) {
    const c=caso();
    const json=c.gerar();
    mudar(c);
    const antes=structuredClone(c.t);
    c.aplicar(json);
    assert.deepEqual(c.t,antes);
  }
  const c=caso();
  const json=c.gerar();
  json.F01[0].enunciado='Texto da fila';
  c.aplicar(json);
  assert.doesNotMatch(JSON.stringify(c.t),/Texto da fila/);
});

test('aceita a comparação da janela complementar somente quando exportada na mesma avaliação',()=>{
  const c=caso();
  c.v.complemento={trechos:c.v.trechos};
  c.v.trechos=[];
  assert.equal(c.gerar().F01.length,1);
  c.v.complemento.avisos=['parcial'];
  assert.deepEqual(c.gerar(),{});
});
