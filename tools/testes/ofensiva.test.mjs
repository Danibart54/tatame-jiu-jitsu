// Pedido do dono (02/01/2027): dia perdido não zera a ofensiva; tira um do total.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hoje, somarDias } from '../../public/js/nucleo/datas.js';
import * as E from '../../public/js/nucleo/estado.js';

/** `mapa` vai do dia mais antigo até hoje: x = feito, . = perdido. */
const com = (mapa) => {
  const h = hoje(), treinos = [...mapa].flatMap((c, i) => (c === 'x' ? [{ id: 't' + i, data: somarDias(h, i - mapa.length + 1), tipos: ['aula'] }] : []));
  E.iniciar({ carregar: () => ({ versao: 2, treinos }), salvar() {} });
  const { atual, recorde, perdidos, emRisco } = E.sequenciaDias();
  return [atual, recorde, perdidos, emRisco];
};

test('cada dia feito soma um, cada dia perdido tira um, e hoje só conta depois que acaba', () => {
  assert.deepEqual(com('.'), [0, 0, 0, false]);
  assert.deepEqual(com('xxxx'), [4, 4, 0, false]);
  assert.deepEqual(com('xxxx.'), [4, 4, 0, true], 'hoje ainda não acabou');
  assert.deepEqual(com('xxxx..'), [3, 4, 1, true], 'ontem falhou: menos um, sem zerar');
  assert.deepEqual(com('xxxx.x'), [4, 4, 0, false]);
  assert.deepEqual(com('xxxxx..xx'), [5, 5, 0, false]);
});
test('nunca fica abaixo de zero, e recomeça do zero depois de muito tempo parado', () => {
  assert.deepEqual(com('xx........'), [0, 2, 7, false]);
  assert.deepEqual(com('xx........x'), [1, 2, 0, false]);
  assert.deepEqual(com('x..x..x.'), [1, 1, 0, true]);
});
test('treino com data no futuro não entra na conta', () => {
  const h = hoje();
  E.iniciar({ carregar: () => ({ versao: 2, treinos: [{ id: 'a', data: h, tipos: ['aula'] }, { id: 'b', data: somarDias(h, 3), tipos: ['aula'] }] }), salvar() {} });
  assert.equal(E.sequenciaDias().atual, 1);
});
