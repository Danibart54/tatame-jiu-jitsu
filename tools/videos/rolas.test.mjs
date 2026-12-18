import {test} from 'node:test';
import assert from 'node:assert/strict';
import { normalizarRolas, resumoRolas } from '../../public/js/rolas.js';
import { normalizarTreino } from '../../public/js/estado.js';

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
