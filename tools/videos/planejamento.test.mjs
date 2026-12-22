import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {agendaSemanal,chavePlano,mapaVulneravel,preferencias} from '../../public/js/planejamento.js';

const {tecnicas} = JSON.parse(readFileSync(new URL('../../public/data/biblioteca.json',import.meta.url)));
const dia='2026-12-21'; // Segunda-feira
const todos = [0,1,2,3,4,5,6];
const construir = (op,estado={}) => agendaSemanal(estado,tecnicas,dia,{dias:todos,...op});

test('preferências separam contas e visitante e descartam datas impossíveis',()=>{
  assert.equal(new Set([chavePlano(),chavePlano('visitante'),chavePlano('outra')]).size,3);
  assert.deepEqual(preferencias({faixa:'erro',meta:'x',data:'2026-02-30',dias:[8,1,1]},{}),
    {meta:'semana',faixa:'branca',foco:'todas',data:'',dias:[1]});
  for(const data of ['2026-12-20','2026-02-30','2028-01-05',''])
    assert.ok(construir({meta:'exame',data}).erro);
});

test('a agenda respeita pausa, foco, dias escolhidos e não altera o histórico',()=>{
  const estado={planos:{[dia]:{tecnicaId:'G05'}}};
  const antes=structuredClone(estado);
  const {dias}=construir({dias:[1,3]},estado).semanas[0];
  assert.equal(dias.length,7);
  assert.equal(dias[0].tecnica.id,'G05');
  assert.equal(dias.filter(d=>d.tipo==='livre').length,5);
  assert.deepEqual(estado,antes);
  assert.ok(construir({}, {pausas:{[dia]:{ativa:true}}}).semanas[0].dias.every(d=>d.tipo==='pausa'));
});

test('o exame não inclui evolução, respeita modalidade e termina no evento',()=>{
  const {semanas}=construir({meta:'exame',data:'2027-01-05',foco:'nogi'});
  assert.deepEqual(semanas.map(s=>s.dias.length),[7,7,2]);
  assert.equal(semanas.at(-1).dias.at(-1).tipo,'evento');
  const alvos=semanas.flatMap(s=>s.dias).filter(d=>d.tecnica);
  assert.ok(alvos.length && alvos.every(d=>d.tecnica.bloco<=10 && d.tecnica.modalidade!=='gi'));
  assert.ok(construir({meta:'exame',data:'2027-01-05'}).semanas[0].dias[0].tecnica.obrigatoria);
});

test('campeonato reserva última semana para posições conhecidas',()=>{
  const plano=construir({meta:'campeonato',data:'2026-12-24'}, {progresso:{G02:{tentativas:1}}});
  assert.equal(plano.semanas[0].dias[0].tecnica.id,'G02');
  assert.equal(plano.semanas[0].dias.at(-1).tipo,'evento');
  assert.equal(construir({meta:'campeonato',data:dia}).semanas[0].dias.length,1);
});

test('mapa não duplica placar e rola nem atribui alvo às sequências ambíguas',()=>{
  const evento={tipo:'finalizacao_sofrida',tecnicaId:'G05'};
  const rolas={detalhes:[{eventos:[evento]}]};
  const treino={data:dia,rolas,placar:{sofri:['G05','G23','ZZ'].map(tecnicaId=>({tecnicaId,resultado:'finalizacao'}))}};
  const mapa=mapaVulneravel([treino,{data:'2026-11-22',rolas},{data:'2026-11-21',rolas},{data:'2026-12-22',rolas}],tecnicas,dia);
  assert.equal(mapa.total,4);
  assert.equal(mapa.indefinidas,2);
  assert.equal(mapa.zonas.find(x=>x.nome==='Pescoço').total,2);
});
