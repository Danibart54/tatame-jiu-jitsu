import test from 'node:test';
import assert from 'node:assert/strict';
import {revisaoPrivada} from '../videos/revisao-privada.mjs';

const fonte={youtube_id:'abcdefghijk',inicio_seg:61,fim_seg:80,evidencia:'<script>alert(1)</script>'};
const dados={progresso:{processados:1,videos:3,pendentes:1,falhas:1},quizzes:[],expansao:[]};
test('ordena divergências, mantém os segundos e omite informações fora do parecer',()=>{
  const q={status:'parcial',fontes:[{...fonte,status:'confirmada'}],enunciado:'Segunda questão'};
  const outra={...q,fontes:[{...fonte,status:'contraditoria'}],enunciado:'Primeira questão'};
  const html=revisaoPrivada({...dados,quizzes:[q,outra,{status:'geral',enunciado:'ocultar'}],memoria:'ocultar'},[]);
  assert.ok(html.indexOf('Primeira questão')<html.indexOf('Segunda questão'));
  assert.match(html,/watch\?v=abcdefghijk&amp;t=61s/);
  assert.match(html,/1:01 – 1:20/);
  assert.doesNotMatch(html,/ocultar|<script>/);
  assert.match(html,/&lt;script&gt;/);
});

test('só inclui vídeos em revisão e candidatos triados, sem notas privadas ou links injetados',()=>{
  const v={oficial:true,tecnicas:[],status:'analisado',titulo:'Aula',nota:'ocultar'};
  const c={status:'Revisão pendente',candidato:'javascript:alert(1)',titulo:'Teste',trechos:[fonte]};
  const html=revisaoPrivada({...dados,expansao:[c,{...c,titulo:'ocultar',status:'Na fila de análise'}]},
    [v,{...v,status:'rejeitado',titulo:'ocultar'}]);
  assert.match(html,/Aula/);
  assert.match(html,/Teste/);
  assert.doesNotMatch(html,/javascript:|ocultar/);
});
