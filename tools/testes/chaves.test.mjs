import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirChaves, juntarChaves } from '../../public/js/nucleo/chaves.js';

test('chaves de pergunta encolhem sem perder nenhuma e voltam iguais', () => {
  const lista = ['F01-Q1', 'F01-Q3', 'F01#0', 'F01-V27c8bd74e6cb4a55', 'F01-Q12', 'S01-Q2'];
  const junta = juntarChaves('F01', lista);
  assert.deepEqual(junta, ['#0', '-Q13', 'F01-V27c8bd74e6cb4a55', 'F01-Q12', 'S01-Q2']);
  assert.deepEqual(abrirChaves('F01', junta).sort(), [...lista].sort());
  assert.deepEqual(juntarChaves('F01', junta), junta, 'juntar de novo não muda');
});

test('formato antigo e novo se misturam, e técnica unida guarda o id de origem', () => {
  assert.deepEqual(juntarChaves('F01', ['-Q12', 'F01-Q2', 'F01-Q4']), ['-Q124']);
  assert.deepEqual(juntarChaves('P01', abrirChaves('F08', ['-Q1'])), ['F08-Q1']);
  assert.deepEqual(abrirChaves('F01', undefined), []);
});
