import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../public/js/regras/sinta.js';

test('repetições: trecho curto repete mais, sem passar de quatro; no escuro não há vídeo', () => {
  assert.equal(R.repeticoes({ ini: 39, fim: 42 }, 'ver'), 2);
  assert.equal(R.repeticoes({ ini: 0, fim: 2 }, 'sentir'), 3);
  assert.equal(R.repeticoes({ ini: 0, fim: 1 }, 'ver'), 4);
  assert.equal(R.repeticoes({ ini: 0, fim: 30 }, 'ver'), 1);
  assert.equal(R.repeticoes({ ini: 0, fim: 15 }, 'ver'), 2);
  assert.deepEqual(['escuro', 'conferir'].map((f) => R.repeticoes({ ini: 0, fim: 5 }, f)), [0, 1]);
});

test('a próxima rodada foca o primeiro passo que faltou', () => {
  assert.equal(R.proximoPasso(4, new Set([0, 2]), 0), 1);
  assert.equal(R.proximoPasso(3, new Set([0, 1, 2]), 2), 0);
  assert.equal(R.proximoPasso(3, new Set([0, 1, 2]), 0), 1);
  assert.equal(R.textoDaNota(['Pegar', 'Girar'], new Set([0])), 'Na cabeça ainda me escapa: “Girar”.');
});
