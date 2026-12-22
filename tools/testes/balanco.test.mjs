import test from 'node:test';
import assert from 'node:assert/strict';
import { compararMeses, balanco } from '../../public/js/regras/balanco.js';
import { padroesPositivos } from '../../public/js/regras/padroes.js';

test('comparativo limita os dois meses ao mesmo intervalo inclusive no ano bissexto', () => {
  const dias = ['2028-02-29', '2028-03-29','2028-03-30','2028-03-31'];
  const [atual, anterior] = compararMeses(dias.map(data => ({ data })), '2028-03-31');
  assert.equal(atual.ate, '2028-03-29');
  assert.equal(atual.treinos, 1);
  assert.equal(anterior.treinos, 1);
  assert.equal(compararMeses([], '2028-01-02')[1].ate, '2027-12-02');
});

test('conta só resultados compatíveis com tentativas explícitas e não duplica finalizações', () => {
  const tecnicaId = 'P01';
  const placar = { eu: ['passagem','finalizacao'].map(resultado => ({ resultado, tecnicaId })) };
  const rolas = { faixas:[''], detalhes:[{eventos:[{tipo:'finalizacao'}]}], tentativas:[{tecnicaId, resultado:'passagem', total:3}] };
  const r = balanco([{placar, rolas}, {placar}]);
  assert.equal(r.fiz, 2);
  assert.equal(r.sucessos, 1);
  assert.equal(r.tentativas, 3);
});

test('padrão positivo requer dois rolas e não atravessa perdas', () => {
  const serie = [{ tipo:'passagem' },{ tipo:'finalizacao', tecnicaId:'L01' }];
  const rola = { eventos:[...serie, ...serie] };
  assert.deepEqual(padroesPositivos([rola,{eventos:[serie[0],{tipo:'perda'},serie[1]]}]), []);
  assert.equal(padroesPositivos([rola, rola])[0].n, 2);
});
