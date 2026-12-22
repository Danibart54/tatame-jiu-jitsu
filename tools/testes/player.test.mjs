import test from 'node:test';
import assert from 'node:assert/strict';
import { velocidades, segundoAtual, iniciarLoop } from '../../public/js/nucleo/player.js';

test('controles só usam velocidades e segundos retornados pelo YouTube', () => {
  assert.deepEqual(velocidades(null), []);
  assert.deepEqual(velocidades({ getAvailablePlaybackRates: () => [1, 0.5, 1, NaN, 0] }), [0.5, 1]);
  assert.equal(segundoAtual({ getCurrentTime: () => 0.9 }), 0);
  assert.equal(segundoAtual({ getCurrentTime() { throw Error(); } }), null);
  assert.equal(segundoAtual(null), null);
});

const tr = { inicio_seg: 12, fim_seg: 15 };

test('loop A–B respeita pausa, término, troca de tela e encerramento', t => {
  let tick, encerrado = false, vigente = true, estado = 1, segundo = 12, plays = 0;
  t.mock.method(globalThis, 'setInterval', fn => { tick = fn; return 42; });
  t.mock.method(globalThis, 'clearInterval', id => { assert.equal(id, 42); encerrado = true; });
  const player = {
    getPlayerState: () => estado, getCurrentTime: () => segundo,
    seekTo(s) { assert.equal(s, 12); segundo = s; }, playVideo() { plays++; },
  };
  const parar = iniciarLoop(player, tr, () => vigente, assert.fail);
  tick();
  segundo = 15;
  estado = 2;
  tick();
  assert.equal(plays, 1);
  estado = 1;
  tick();
  assert.equal(plays, 2);
  tick();
  estado = 0;
  tick();
  tick();
  assert.equal(plays, 3);
  vigente = false;
  tick();
  assert.equal(encerrado, true);
  encerrado = false;
  parar();
  assert.equal(encerrado, true);
});

test('loop rejeita trecho aberto e sinaliza API indisponível', () => {
  assert.equal(iniciarLoop(null, { inicio_seg: 3 }, () => true, assert.fail), null);
  let falhou = false;
  assert.equal(iniciarLoop(null, tr, () => true, () => { falhou = true; }), null);
  assert.equal(falhou, true);
});
