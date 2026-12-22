import {test} from 'node:test';
import assert from 'node:assert/strict';
import { normalizarRolas, resumoRolas } from '../../public/js/regras/rolas.js';
import { normalizarTreino } from '../../public/js/nucleo/estado.js';

const golpe = { resultado:'finalizacao', tecnicaId:'G03' };
const tentativas = total => [{ tecnicaId:'G03', total }];

test('treinos sem contagem continuam sem estimativa de tentativas e de rolas', () => {
  const t = normalizarTreino({ tipo:'rola', placar:{ eu:[golpe] } });
  assert.ok(!('rolas' in t));
  const r = resumoRolas([t]);
  assert.equal(r.quantidade,0);
  assert.deepEqual(r.eficiencia,[]);
  assert.equal(r.placar.eu.finalizacao,1);
});

test('somente os acertos dos treinos com denominador válido entram na taxa da técnica', () => {
  const r = resumoRolas([
    { placar:{ eu:[golpe, golpe], sofri:[golpe] }, rolas:{ tentativas:tentativas(3) } },
    { rolas:{ tentativas:tentativas(2) } },
    { placar:{ eu:[golpe, golpe] }, rolas:{ tentativas:tentativas(1) } },
    { placar:{ eu:[golpe, {resultado:'passagem'}], sofri:[{resultado:'raspagem'}] } }
  ]);
  assert.deepEqual(r.eficiencia,[{tecnicaId:'G03', sucessos:2, tentativas:5, treinos:2, percentual:40}]);
  assert.deepEqual(r.placar,{eu:{ finalizacao:5, passagem:1 }, sofri:{ finalizacao:1, raspagem:1 }});
});

test('cada faixa conta um rola, cada dificuldade conta uma vez por treino e IDs convergentes somam tentativas', () => {
  const rolas = normalizarRolas({
    faixas:['azul','azul','invalid'], dificuldades:['Costas','Costas','invalid'],
    tentativas:[...tentativas(2), {tecnicaId:'antigo', total:3}, ...tentativas(-1), ...tentativas(1.1)]
  }, id => id === 'antigo' ? 'G03' : id);
  assert.deepEqual(rolas.tentativas,tentativas(5));
  const r = resumoRolas([{rolas}]);
  assert.deepEqual(r.faixas,[['azul',2],['',1]]);
  assert.deepEqual(r.dificuldades,[['Costas',1]]);
  assert.equal(r.quantidade,3);
  assert.equal(r.eficiencia[0].percentual,0);
});

test('detalhes mantêm ordem, remapeiam golpes e preservam faixa sem duplicar o placar', () => {
  const eventos = [{tipo:'perda', posicao:'Guarda aberta'}, {tipo:'isolamento'}, {tipo:'finalizacao_sofrida', tecnicaId:'antigo'}];
  const r = normalizarRolas({
    faixas:['','azul'], detalhes:[null, {apelido:'  A   1 ', eventos:[null, ...eventos, {tipo:'__proto__'}]}]
  }, id => id === 'antigo' ? 'G03' : id);
  assert.deepEqual(r.detalhes[0],{apelido:'',eventos:[]});
  assert.equal(r.detalhes[1].apelido,'A 1');
  assert.deepEqual(r.detalhes[1].eventos,[...eventos.slice(0,2), {tipo:'finalizacao_sofrida',tecnicaId:'G03'}]);
  const t = normalizarTreino({rolas:r,placar:{sofri:[golpe]}});
  assert.deepEqual(t.rolas,r);
  assert.equal(resumoRolas([t]).placar.sofri.finalizacao,1);
});

test('rolas antigos continuam anônimos e eventos incompletos não inventam técnicas ou posições', () => {
  const antigo = normalizarRolas({faixas:['azul','']});
  assert.deepEqual(antigo.detalhes,[{apelido:'',eventos:[]},{apelido:'',eventos:[]}]);
  const r = normalizarRolas({faixas:[''], detalhes:[{apelido:0,eventos:[{tipo:'defesa',tecnicaId:1,posicao:' inválida '},{tipo:'defesa'}]}]});
  assert.deepEqual(r.detalhes,[{apelido:'', eventos:[{tipo:'defesa'},{tipo:'defesa'}]}]);
});
