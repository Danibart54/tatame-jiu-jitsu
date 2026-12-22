import test from 'node:test';
import assert from 'node:assert/strict';
import { errosRevisoes, revisoesVideo, perguntaGeral } from '../videos/evidencia.mjs';
import { base } from '../../public/js/nucleo/dados.js';
import * as E from '../../public/js/nucleo/estado.js';
import { urlEmbed } from '../../public/js/nucleo/video.js';

const a='abcdefghijk', b='ABCDEFGHIJK';
const videos=[a,b].map(youtube_id=>({youtube_id}));
const p={id:'G01-Q1',tipo:'erro',enunciado:'Qual ajuste?'};
const t={id:'G01',videos,perguntas:[p],revisoes_quiz:{[p.id]:[{youtube_id:a,timestamp_seg:0},{youtube_id:b,timestamp_seg:15}]}};
const corte={tecnica_id:t.id,inicio_seg:0,fim_seg:20,evidencia:'Nota reservada.'};
const analises=Object.fromEntries([a,b].map(id=>[id,{status:'aprovado',trechos:[corte]}]));
const iniciar=()=>E.iniciar({carregar:()=>null,salvar() {}});

test('a revisão da pergunta geral não altera o sorteio nem publica as notas da análise',()=>{
  iniciar();
  assert.deepEqual(errosRevisoes(t,[p],analises),[]);
  const revisoes_video=revisoesVideo(p,t,analises,0);
  assert.equal(revisoes_video.length,2);
  assert.ok(!JSON.stringify(revisoes_video).includes(corte.evidencia));
  const geral={...p,revisoes_video};
  assert.ok(perguntaGeral(geral));
  const ficha={...t,perguntas:[geral]};
  assert.equal(E.montarQuiz(ficha,{semVideo:true,total:1})[0].id,p.id);
  const trecho=E.revisaoQuiz(geral,ficha,b);
  assert.equal(trecho.origem,'aprovado');
  assert.equal(trecho.youtube_id,b);
  assert.equal(new URL(urlEmbed(trecho)).searchParams.get('end'),'20');
  assert.equal(new URL(urlEmbed(trecho)).searchParams.get('start'),'15');
  assert.equal(E.revisaoQuiz(geral,ficha,a).inicio_seg,0);
  assert.ok(E.revisaoQuiz(geral,ficha,'12345678901').outraAula);
});

test('nega revisões não aprovadas ou de outra técnica, com intervalo exclusivo no fim',()=>{
  const ref={...p,youtube_id:a,timestamp_seg:0};
  for (const banco of [{},{[a]:{...analises[a],status:'revisao'}},...[{tecnica_id:'G02'},{fim_seg:31},{evidencia:' '}]
    .map(mod=>({[a]:{...analises[a],trechos:[{...corte,...mod}]}}))]) {
    assert.ok(errosRevisoes(t,[p],banco).length);
    assert.deepEqual(revisoesVideo(ref,t,banco,0),[]);
  }
  assert.deepEqual(revisoesVideo({...ref,timestamp_seg:20},t,analises,0),[]);
  assert.equal(revisoesVideo(ref,t,analises,0)[0].fim_seg,20);
  assert.ok(errosRevisoes(t,[ref],analises).length);
  assert.ok(errosRevisoes({...t,videos:[videos[0]]},[p],analises).length);
});

test('chaves antigas exigem o mesmo enunciado e não podem apontar para uma pergunta removida',()=>{
  const geral={enunciado:p.enunciado};
  const pos={...t,revisoes_quiz:{'G01#0':[{youtube_id:a,timestamp_seg:12,enunciado:p.enunciado}]}};
  assert.deepEqual(errosRevisoes(pos,[geral],analises),[]);
  assert.equal(revisoesVideo(geral,pos,analises,0).length,1);
  assert.ok(errosRevisoes(pos,[{enunciado:'Diferente'}],analises).length);
  assert.ok(errosRevisoes(pos,[],analises).length);
});

test('sem curadoria o aluno pode rever a aula ou a marcação, nunca um recorte supostamente confirmado',()=>{
  iniciar();
  assert.equal(E.revisaoQuiz({...p,timestamp_seg:15},t,b).origem,'aula');
  E.marcarTrecho({youtubeId:b,tecnicaId:t.id,inicio_seg:42});
  assert.equal(E.revisaoQuiz(p,t,b).origem,'pessoal');
  const q={...p,revisoes_video:revisoesVideo(p,t,analises,0)};
  assert.equal(E.revisaoQuiz(q,t,b).origem,'aprovado');
  E.registrarFalhaVideo(b,t.id,101);
  assert.equal(E.revisaoQuiz(q,t,b).youtube_id,a);
  assert.equal(E.revisaoQuiz({...q,youtube_id:b,timestamp_seg:15},t,b),null);
  base.porId.set('G02',{id:'G02',videos:[videos[0]]});
  const vizinha=E.revisaoQuiz({...q,vizinha:'G02'},t,b);
  assert.equal(vizinha.origem,'aula');
  assert.equal(vizinha.tecnicaId,'G02');
});
