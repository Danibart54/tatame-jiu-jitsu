import test from 'node:test';
import assert from 'node:assert/strict';
import { mesclar as juntarTatame } from '../../public/js/nucleo/estado.js';
import * as E from '../../prato/src/nucleo/estado.ts';
import { idRegistro, juntar, separar } from '../../prato/src/regras/registros.ts';
const dia = '2026-12-23';
const antes = dia + 'T12:00:00.000Z',
  depois = dia + 'T13:00:00.000Z';
const item = (grupo, dados, editadoEm = antes) =>
  Object.fromEntries(separar(grupo, dados).map((x) => [idRegistro(grupo, x.chave), { ...x, editadoEm }]));
const ler = (e, g) => juntar(g, E.lista('temporada', e), null);
test('registros de dois dispositivos sobrevivem à sincronização, exclusão e restauração', () => {
  const rotina = { nome: 'Produto', inicio: dia, hora: '11:10', dias: { [dia]: '11:12' } };
  const a = {
    temporada: {
      ...item('esforco', { a: 7, b: 3 }),
      ...item('marco', { inicio: dia, dias: 30, alvo: 9 }),
      ...item('rotulos', { t5: { Ferro: 12 } }),
      ...item('precos', { 'item:Pão francês': '12,50' }),
      ...item('suplementos', [rotina]),
    },
  };
  const b = {
    temporada: {
      ...item('esforco', { a: 8, c: 10 }, depois),
      ...item('experimento', { inicio: dia, n: 14, meta: 'Ler' }),
      ...item('relogio', { [dia]: { data: dia, passos: 1200 } }),
      [idRegistro('esforco', 'b')]: { excluido: true, editadoEm: depois },
    },
  };
  const r = E.mesclar(a, b);
  assert.deepEqual(r, E.mesclar(b, a));
  assert.deepEqual(ler(E.mesclar(r, a), 'esforco'), { a: 8, c: 10 });
  assert.equal(ler(r, 'precos')['item:Pão francês'], '12,50');
  assert.deepEqual(ler(r, 'suplementos'), [rotina]);
  assert.equal(ler(r, 'marco').alvo, 9);
  assert.equal(ler(r, 'experimento').n, 14);
  assert.equal(ler(r, 'rotulos').t5.Ferro, 12);
  assert.equal(ler(r, 'relogio')[dia].passos, 1200);
  assert.deepEqual(E.limpar(JSON.parse(JSON.stringify(r))), r);
});
test('registro inválido não entra no diário', () => {
  assert.deepEqual(separar('esforco', { a: 34, b: '10' }), []);
  assert.deepEqual(separar('marco', { inicio: '2026-02-30', dias: 90, alvo: 5 }), []);
  assert.deepEqual(separar('relogio', { [dia]: { data: dia, bpm: 987 } }), []);
  assert.deepEqual(E.limpar({ temporada: { abc: { grupo: 'esforco', chave: 'a', valor: 3 } } }).temporada, {});
});
test('marcos de ambos os aparelhos se unem e a exclusão prevalece sobre o backup antigo', () => {
  const m = { nome: 'Faixa azul', data: dia, tipo: 'Graduação' };
  const a = { versao: 2, passaporte: [{ ...m, id: 'aa1' }] };
  const b = { versao: 2, passaporte: [{ ...m, id: 'bb1', nome: 'Prata', tipo: 'Medalha' }] };
  const unido = juntarTatame(a, b);
  assert.equal(unido.passaporte.length, 2);
  const fim = juntarTatame({ ...unido, passaporte: [b.passaporte[0]], excluidos: { aa1: depois } }, a);
  assert.deepEqual(fim.passaporte, b.passaporte);
});
