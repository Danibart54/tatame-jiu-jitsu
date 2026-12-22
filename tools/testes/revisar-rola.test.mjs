import test from 'node:test';
import assert from 'node:assert/strict';
import { diferenca, destaques, lerMomentos, marcar } from '../../public/js/regras/revisar-rola.js';

const m = marcar(2, 9, 'perda', '  teste  ', 'G01');
const tecnicas = new Set(['G01']);
const dados = { versao: 1, duracao_seg: 9, momentos: [m] };
test('Limita trechos às bordas, importa relatório e descarta campos extras', () => {
  assert.equal(m.inicio_seg, 0);
  assert.equal(m.observacao, 'teste');
  assert.equal(marcar(9, 9, 'revisao', '').fim_seg, 9);
  const relatorio = { ...dados, momentos: [{ ...m, extra: 'ignorar' }] };
  assert.deepEqual(lerMomentos(relatorio, 9, tecnicas), [m]);
});
test('Recusa relatório incompatível inteiro antes de misturar marcações', () => {
  for (const erro of [{ inicio_seg: -1 }, { fim_seg: NaN }, { fim_seg: 10 },
    { tecnica_id: 'X' }, { tipo: 'constructor' }, { observacao: {} }, { alternativa: 1 }]) {
    assert.throws(() => lerMomentos({ ...dados, momentos: [m, { ...m, ...erro }] }, 9, tecnicas));
  }
  assert.throws(() => lerMomentos(dados, 11, tecnicas));
  assert.throws(() => lerMomentos({ ...dados, momentos: Array(101).fill(m) }, 9, tecnicas));
});
test('Compara cor, ignora alfa e separa mudanças próximas', () => {
  assert.equal(diferenca([0,0,0,0], [255,255,255,0]), 255);
  assert.equal(diferenca([0,0,0,0], [0,0,0,255]), 0);
  assert.deepEqual(destaques([{ segundo: 1, valor: 2 }], 12), []);
  const lista = destaques([{ segundo: 2, valor: 20 }, { segundo: 3, valor: 60 }, { segundo: 10, valor: 25 }], 12);
  assert.deepEqual(lista.map((x) => x.fim_seg), [6, 12]);
});
