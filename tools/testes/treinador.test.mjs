import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { orientarAluno } from '../../public/js/regras/treinador.js';
import { base } from '../../public/js/nucleo/dados.js';

const { tecnicas, guias } = JSON.parse(readFileSync(new URL('../../public/data/biblioteca.json', import.meta.url)));
base.guias = guias;
const dia = '2026-04-30';
const orientar = estado => orientarAluno(estado, tecnicas, dia);
const golpe = tecnicaId => ({ tecnicaId, resultado: 'finalizacao' });
const quiz = (tecnicaId, acertos, ts) => ({ data: dia, tecnicaId, acertos, total: 5, ts });
const vazio = { sugestoes: [], lacunas: [] };

test('sem histórico identificável não deduz dificuldade nem atribui domínio', () => {
  assert.deepEqual(orientar({}), vazio);
  assert.deepEqual(orientar({
    treinos: [{data:dia, placar:{sofri:[golpe('ZZ99'),golpe('')]}}, {data:dia, plano:{tecnicaId:'G05',testou:'nao'}}],
    progresso:{G05:{dominada:true,dominadaEm:'2026-05-01'}},
    analises:[quiz('S15',8),quiz('S17',-1),quiz('G05',NaN)],
  }), vazio);
});

test('uma fonte por finalização, período inclusivo e histórico preservado', () => {
  const rolas = { detalhes:[{ eventos:[{tipo:'finalizacao_sofrida',tecnicaId:'G05'}] }] };
  const treino = {data:'2026-04-01',placar:{sofri:[golpe('G05')]},rolas};
  const estado = {treinos:[treino,{data:dia,rolas},{...treino,data:'2026-03-31'},{...treino,data:'2026-05-01'}]};
  const antes = structuredClone(estado);
  const { sugestoes } = orientar(estado);
  assert.equal(sugestoes.length,1);
  assert.equal(sugestoes[0].ataqueId,'G05');
  assert.equal(sugestoes[0].id,'S17');
  assert.match(sugestoes[0].motivo,/2 vezes em 2 treinos/);
  assert.deepEqual(estado,antes);
});

test('lacunas exigem domínio nas revisões ou sucesso em dois treinos distintos', () => {
  const t = {data:dia,placar:{eu:[golpe('G05'),golpe('G05')]},rolas:{detalhes:[{eventos:[{tipo:'finalizacao',tecnicaId:'G05'}]}]}};
  assert.deepEqual(orientar({treinos:[t]}).lacunas,[]);
  const {lacunas} = orientar({treinos:[t,{data:'2026-04-20',rolas:t.rolas}]});
  assert.equal(lacunas[0].defesaId,'S17');
  assert.match(lacunas[0].motivo,/em 2 treinos/);
  const progresso = {G05:{dominada:true}, S17:{tentativas:1,aprovacoes:0}};
  assert.match(orientar({progresso}).lacunas[0].motivo,/precisa de revisão/);
  assert.deepEqual(orientar({progresso,analises:[quiz('S18',4)]}).lacunas,[]);
  assert.deepEqual(orientar({progresso:{...progresso,S17:{dominada:true}}}).lacunas,[]);
});

// Golpe de kimono que ainda só tem guia de defesa; a expansão vai dando técnica aos outros.
const SO_GUIA = guias.find(g=>g.defende?.length===1 && tecnicas.find(t=>t.id===g.defende[0])?.modalidade==='gi' && !tecnicas.find(t=>t.id===g.defende[0]).ligacoes.some(l=>l.tipo==='defesa'));
const SEM = SO_GUIA.defende[0];

test('separa ausência na biblioteca, modalidade e relações pendentes de aprovação', () => {
  const progresso = {G01:{dominada:true},Q07:{dominada:true},[SEM]:{dominada:true}};
  const todas = orientar({progresso});
  assert.equal(todas.lacunas.find(x=>x.ataqueId==='G01').defesaId,'ES42');
  assert.equal(todas.lacunas.find(x=>x.ataqueId===SEM).defesaId,null);
  assert.equal(todas.lacunas.find(x=>x.ataqueId==='Q07').defesaId,'NE08');
  assert.equal(orientar({progresso,config:{foco:'gi'}}).lacunas.find(x=>x.ataqueId==='Q07').defesaId,null);
  assert.ok(!orientar({progresso,config:{foco:'nogi'}}).lacunas.some(x=>x.ataqueId==='G01'));
  const r = orientar({treinos:[{data:dia,placar:{sofri:[golpe(SEM)]}}]});
  assert.equal(r.sugestoes[0].tipo,'orientacao');
  assert.equal(r.sugestoes[0].id,SEM);
  assert.equal(r.sugestoes[0].guiaId,SO_GUIA.id);
  assert.ok(r.sugestoes[0].motivo.includes(SO_GUIA.nome));
  assert.equal(todas.lacunas.find(x=>x.ataqueId===SEM).guiaId,SO_GUIA.id);
});

test('plano e técnica marcada contam uma vez e o quiz mais recente vence', () => {
  const t = {data:dia,naoFuncionouIds:['G02','G05'],plano:{tecnicaId:'G02',testou:'quase'}};
  const estado = {treinos:[t],analises:[quiz('S15',2,20),quiz('S15',5,10),quiz('G02',2,20),quiz('S19',3,15)]};
  const {sugestoes} = orientar(estado);
  assert.equal(sugestoes.length,3);
  assert.equal(new Set(sugestoes.map(x=>x.id)).size,3);
  assert.match(sugestoes.find(x=>x.id==='G02').motivo,/em 1 treino /);
  assert.match(sugestoes.find(x=>x.id==='S15').motivo,/2 de 5/);
  t.plano.testou='saiu';
  assert.equal(orientar({treinos:[t]}).sugestoes.length,1);
});

test('revisões vencidas vêm antes de aplicar o que já foi aprovado', () => {
  const progresso = {G02:{revisao:{proxima:dia}},G05:{revisao:{proxima:'2026-04-25'}}};
  const {sugestoes} = orientar({progresso,analises:[quiz('Q07',5,10)]});
  assert.deepEqual(sugestoes.map(x=>x.id),['G05','G02','Q07']);
  assert.deepEqual(sugestoes.map(x=>x.tipo),['revisao','revisao','aplicacao']);
});

test('defender um golpe não é aplicar esse ataque, e defesa praticada conta como cobertura', () => {
  const defesa = tecnicaId => ({ data:dia,rolas:{ detalhes:[{eventos:[{tipo:'defesa',tecnicaId}]}] } });
  assert.deepEqual(orientar({treinos:[defesa('G05'),defesa('G05')]}),vazio);
  const progresso = {G05:{dominada:true}};
  assert.deepEqual(orientar({progresso,treinos:[defesa('S17')]}).lacunas,[]);
  assert.equal(orientar({progresso:{[SEM]:{dominada:true}}}).sugestoes[0].tipo,'orientacao');
});

test('placar e detalhe de uma passagem sofrida não somam dois eventos', () => {
  const eventos = [{tipo:'passagem_sofrida',tecnicaId:'P03'}];
  const treino = {data:dia,rolas:{detalhes:[{eventos}]}};
  assert.equal(orientar({treinos:[treino]}).sugestoes[0].id,'P22');
  treino.placar = {sofri:[{tecnicaId:'P03',resultado:'passagem'}]};
  assert.match(orientar({treinos:[treino]}).sugestoes[0].motivo,/1 vez em 1 treino/);
});

test('passagens e raspagens registradas em rolas de dois treinos revelam lacunas', () => {
  const eventos = [{tipo:'passagem',tecnicaId:'P03'},{tipo:'raspagem',tecnicaId:'R01'}];
  const treino = {data:dia,rolas:{detalhes:[{eventos}]}};
  const {lacunas} = orientar({treinos:[treino,{...treino,data:'2026-04-22'}]});
  assert.deepEqual(lacunas.map(l=>l.ataqueId).sort(),['P03','R01']);
});
