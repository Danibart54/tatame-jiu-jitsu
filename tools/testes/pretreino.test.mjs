import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCartao } from '../../public/js/regras/pretreino.js';
import { duvidaAberta, linhaDoTempo } from '../../public/js/regras/caderno.js';
import * as E from '../../public/js/nucleo/estado.js';

const data = '2026-12-22';
const nota = (id, dia, tecnicaIds) => ({ id, data: dia, texto: id, tecnicaIds });

test('sem registros, o cartão fica vazio e não quebra', () => {
  assert.deepEqual(montarCartao({}, { focoId: 'S01', data }), { missao: null, nota: null, notaDoFoco: false, duvida: null, dor: null });
});

test('missão e anotação do foco vêm antes das outras', () => {
  const caderno = [nota('a', '2026-12-10', ['S01']), nota('b', '2026-12-20', ['S02'])];
  const missoes = [{ chave: 'x', tecnicaId: 'S02' }, { chave: 'y', tecnicaId: 'S01' }];
  const c = montarCartao({ caderno }, { focoId: 'S01', missoes, data });
  assert.deepEqual([c.missao.chave, c.nota.id, c.notaDoFoco], ['y', 'a', true]);
  const d = montarCartao({ caderno }, { focoId: 'S09', missoes, data });
  assert.deepEqual([d.missao.chave, d.nota.id, d.notaDoFoco], ['x', 'b', false]);
});

test('dúvida mais nova ainda aberta e dor recente', () => {
  const treinos = [{ id: '1', data: '2026-12-15', duvidas: 'um' }, { id: '2', data: '2026-12-20', duvidas: 'dois', duvidaPerguntada: 'dois' }, { id: '3', data: '2026-08-01', duvidas: 'antiga' }, { id: '4', data: '2026-12-01', dor: 'sim' }];
  const c = montarCartao({ treinos }, { focoId: 'S01', data });
  assert.deepEqual([c.duvida.id, c.dor], ['1', null]);
  assert.equal(montarCartao({ treinos: [{ id: '5', data: '2026-12-12', dor: 'sim' }] }, { data }).dor.id, '5');
});

test('marcar como perguntada vale até a dúvida mudar, e sobrevive à edição do treino', () => {
  E.iniciar({ carregar: () => null, salvar: () => true });
  const t = E.salvarTreino({ data, tipos: ['aula'], tecnicaIds: [], naoFuncionouIds: [], duvidas: 'E se ele abrir a base?' });
  E.marcarDuvida(t.id, true);
  const salvo = () => E.obter().treinos[0];
  assert.equal(duvidaAberta(salvo()), false);
  assert.equal(linhaDoTempo([], [salvo()], { duvidas: true }).length, 0);
  assert.equal(linhaDoTempo([], [salvo()])[0].aberta, false);
  E.salvarTreino({ ...salvo(), duracaoMin: 60 });
  assert.equal(duvidaAberta(salvo()), false);
  E.salvarTreino({ ...salvo(), duvidas: 'Outra' });
  assert.equal(duvidaAberta(salvo()), true);
  E.salvarTreino({ ...salvo(), duvidas: 'E se ele abrir a base?' });
  E.marcarDuvida(t.id, false);
  assert.equal(duvidaAberta(salvo()), true);
});
