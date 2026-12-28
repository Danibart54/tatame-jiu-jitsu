import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPACTAR_ACIMA, LIMITE_NUVEM, desempacotar, empacotar } from '../../public/js/nucleo/pacote.js';

const grande = (n) => ({ treinos: Array.from({ length: n }, (_, i) => ({ id: crypto.randomUUID(), data: '2026-01-01', funcionou: `raspagem número ${i}, ação “boa” 🥋`, tecnicaIds: ['S01'] })) });

test('progresso comum vai como texto que qualquer versão do app lê', async () => {
  const e = grande(100);
  assert.equal(await empacotar(e), JSON.stringify(e));
  assert.deepEqual(await desempacotar(JSON.stringify(e)), e);
});

test('progresso acima do limite cabe compactado e volta igual, com acento e emoji', async () => {
  const e = grande(12000), cru = JSON.stringify(e).length;
  assert.ok(cru > LIMITE_NUVEM && cru > COMPACTAR_ACIMA);
  const texto = await empacotar(e);
  assert.ok(texto.startsWith('gz1:') && texto.length < LIMITE_NUVEM, String(texto.length));
  assert.deepEqual(await desempacotar(texto), e);
});

test('pacote estragado dá erro em vez de virar progresso vazio', async () => {
  const texto = await empacotar(grande(12000));
  await assert.rejects(desempacotar(texto.slice(0, texto.length >> 1)));
  await assert.rejects(desempacotar('gz1:!!!'));
});
