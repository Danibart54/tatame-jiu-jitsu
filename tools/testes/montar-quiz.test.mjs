import test from 'node:test';
import assert from 'node:assert/strict';
import { lerTexto } from '../montar-quiz.mjs';

const pergunta = (n, extra = '') => `${n} | situacao | decidir | passos.1, erro_comum\nCena ${n}\n+ certa ${n} :: resolve\n- a${n} :: não serve\n- b${n} :: não serve aqui\n- c${n} :: não serve agora${extra}`;

test('texto simples vira quiz com a certa marcada e a explicação junto de cada alternativa', () => {
  const [q] = lerTexto(`@F01\nancora: lembre\ndrill: faça\n${pergunta(1)}\n${pergunta(2)}`);
  assert.equal(q.id_tecnica, 'F01'); assert.equal(q.ancora_memoria, 'lembre'); assert.equal(q.dica_drill, 'faça');
  assert.deepEqual(q.perguntas.map((p) => p.id), ['F01-Q1', 'F01-Q2']);
  for (const [i, p] of q.perguntas.entries()) {
    assert.equal(p.alternativas[p.correta], `certa ${i + 1}`); assert.equal(p.explicacoes[p.correta], 'resolve');
    assert.deepEqual(p.apoio, ['passos.1', 'erro_comum']); assert.equal(p.alternativas.length, 4);
  }
  assert.deepEqual(lerTexto(`@F01\n${pergunta(1)}`), lerTexto(`@F01\n${pergunta(1)}`), 'a ordem não muda de uma vez para outra');
});

test('texto com defeito é recusado com a linha do problema', () => {
  assert.throws(() => lerTexto(`@F01\n${pergunta(1, '\n- d :: sobra')}`), /F01-Q1 precisa de uma certa/);
  assert.throws(() => lerTexto(`@F01\n${pergunta(1)}\n${pergunta(1)}`), /repetida/);
  assert.throws(() => lerTexto('@F01\n1 | situacao | decidir | passos.1\nCena\n- sem explicação'), /linha 4: faltou "::"/);
  assert.throws(() => lerTexto('Cena sem técnica'), /linha 1/);
});
