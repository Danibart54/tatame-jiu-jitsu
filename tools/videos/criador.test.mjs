import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarGuias } from '../../public/js/dados.js';
import { lerJogo, caminhoJogo, retirarRamo } from '../../public/js/telas/criador.js';
import { obter, migrar, lerBackup, mesclar } from '../../public/js/estado.js';

const nos = [
  { id: 1, pai: 0, tecnicaId: 'A' },
  { id: 2, pai: 1, tecnicaId: 'B' },
  { id: 3, pai: 1, tecnicaId: 'C' },
  { id: 4, pai: 2, tecnicaId: 'D' },
];
const resolver = id => 'ABCD'.includes(id) ? { id } : null;

test('jogo pessoal preserva irmãos ao editar ou excluir um ramo', () => {
  const editado = lerJogo(nos.map(n => n.id === 2 ? { ...n, tecnicaId: 'A' } : n), resolver);
  assert.deepEqual(caminhoJogo(editado, 4).map(n => n.tecnicaId), ['A', 'A', 'D']);
  assert.deepEqual(retirarRamo(nos, 2), [nos[0], nos[2]]);
  assert.deepEqual(retirarRamo(nos, 1), []);
  assert.deepEqual(caminhoJogo(nos, 3), [nos[0], nos[2]]);
});

test('jogo pessoal rejeita ciclos, irmãos duplicados, dados ausentes e técnicas inexistentes', () => {
  assert.deepEqual(lerJogo(null), []);
  assert.deepEqual(lerJogo([...nos, null, nos[1], { id: 7, pai: 7, tecnicaId: 'C' },
    { id: 8, pai: 1, tecnicaId: 'B' }, { id: 9, pai: 3, tecnicaId: 'X' }], resolver), nos);
});

test('jogo pessoal participa do backup e da mescla das configurações', () => {
  const local = migrar({ ...obter(), config: { jogoPessoal: nos }, atualizadoEm: '2026-01-01T00:00:00Z' });
  assert.deepEqual(lerBackup(JSON.stringify(local)).estado.config.jogoPessoal, nos);
  assert.deepEqual(mesclar(local, obter()).config.jogoPessoal, nos);
});

test('busca de guias aceita código e combina posição e nome sem acentuação', () => {
  const guias = [{ id: 'GU01', posicao_partida: 'Meia guarda', nome: 'Transição' }];
  assert.deepEqual(buscarGuias('gu01', guias), guias);
  assert.deepEqual(buscarGuias('transicao guarda', guias), guias);
  assert.deepEqual(buscarGuias('outra', guias), []);
});
