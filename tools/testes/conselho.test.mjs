import {test} from 'node:test';
import assert from 'node:assert/strict';
import {detectarLacunas} from '../videos/lacunas.mjs';
import {consolidar} from '../videos/conselho.mjs';
import {coordenador} from '../videos/coordenador.mjs';

test('triagem distingue defesa, saída, continuação, referência de exame, vídeo fraco e enunciado repetido',()=>{
  const base={videos:[{youtube_id:'id'}],perguntas:[{id:'q1',enunciado:'Qual a ação?'}]};
  const t=[{...base,id:'A',objetivo_tipo:'finalizar',ligacoes:[{id:'A',tipo:'defesa'}],continuacao:'B'},
    {...base,id:'B',objetivo_tipo:'controlar',posicao_chegada:'X',perguntas:[{id:'q2',enunciado:'QUAL a acao'}]}];
  const pos=[{id:'x',nome:'X',par:'y'},{id:'y',nome:'Y',par:'x'}];
  const videos=[{youtube_id:'id',tecnicas:[{id:'A'},{id:'B'}],status:'candidato',qualidade:{A:{nota:69}}}];
  const antes=structuredClone(t);
  const itens=detectarLacunas(t,videos,pos,[{fase:'exame',ids:['Z']}]);
  assert.deepEqual(t,antes);
  assert.deepEqual(itens.filter(l=>l.tecnica_id==='A').map(l=>l.tipo),['defesa','qualidade']);
  assert.deepEqual(itens.filter(l=>l.tecnica_id==='B').map(l=>l.tipo),['saida','continuacao','repeticao']);
  assert.ok(itens.some(l=>l.tecnica_id==='Z' && l.tipo==='essencial'));
  assert.ok(itens.every(l=>l.agente && l.acao));
  t[0].ligacoes[0].id='B';
  t.push({id:'C',posicao_partida:'Y',objetivo_tipo:'sair'});
  assert.ok(!detectarLacunas(t,videos,pos).some(l=>['defesa','saida'].includes(l.tipo)));
});

test('semana começa segunda à meia-noite do Pacífico, separa reservas sem medição e agrega aprovações',()=>{
  const agora=Date.parse('2026-03-09T07:00:00Z');
  const tarefa={fim:agora,agente:'a',estado:'concluida'};
  const r=consolidar({agora,lista:[{oficial:true,status:'revisao'},{oficial:true,status:'aprovado'}],
    progresso:{tecnicas:3},quizzes:[{status:'parcial'},{status:'geral'}],propostas:[{status:'Aprovação pendente'}],
    lacunas:[],tarefas:[tarefa,tarefa,{...tarefa,entrada:{escopo:'conselho'}},{...tarefa,estado:'falha'}],
    reservas:[{em:agora-1,total:55},{em:agora},{em:agora,total:28}],cota:{}});
  assert.equal(r.inicio,'2026-03-09');
  assert.equal(r.fim,'2026-03-15');
  assert.deepEqual([r.agentes,r.tarefas,r.pedidos,r.tokens,r.semMedicao],[1,2,2,28,1]);
  assert.deepEqual(r.aprovacoes,{videos:1,quizzes:1,propostas:1});
  assert.equal(r.historico[0].tokens,55);
  assert.equal(r.historico[0].inicio,'2026-03-02');
});

test('a ata é atualizada na mesma semana e não duplica as atas anteriores',()=>{
  const c=coordenador({tecnicas:[]});
  const ata={inicio:'2026-03-09',historico:[{}],tokens:50};
  c.registrarConselho(ata);
  c.registrarConselho(ata);
  assert.equal(c.tarefas[0].tentativas,1);
  c.registrarConselho({...ata,tokens:60});
  c.registrarConselho({...ata,inicio:'2026-03-16'});
  assert.equal(c.tarefas.length,2);
  assert.deepEqual(c.tarefas[0].resultado,{inicio:ata.inicio,tokens:60});
});
