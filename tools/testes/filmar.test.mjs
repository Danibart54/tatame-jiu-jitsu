import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../../public/js/regras/filmar.js';

test('vídeo do professor: o que tem trecho vem antes, o que falha fica fora', () => {
  const videos = [{ youtube_id: 'a' }, { youtube_id: 'b' }, { youtube_id: 'c' }];
  const trechos = { b: { inicio_seg: 5, fim_seg: 9 }, c: { inicio_seg: 30, fim_seg: null } };
  const f = (falhos = []) => F.fonteDoProfessor(videos, (v) => trechos[v.youtube_id] ?? null, (id) => falhos.includes(id));
  assert.deepEqual(f(), { youtube_id: 'b', ini: 5, fim: 9, marcado: true });
  assert.deepEqual(f(['b']), { youtube_id: 'c', ini: 30, fim: 50, marcado: true });
  assert.deepEqual(f(['b', 'c']), { youtube_id: 'a', ini: 0, fim: 20, marcado: false });
  assert.equal(f(['a', 'b', 'c']), null);
});

test('corte do aluno fica dentro da gravação', () => {
  assert.deepEqual(F.ajustarCorte({ ini: 0, fim: null }, 8), { ini: 0, fim: 8 });
  assert.deepEqual(F.ajustarCorte({ ini: 2, fim: 5 }, 8), { ini: 2, fim: 5 });
  assert.deepEqual(F.ajustarCorte({ ini: 6, fim: 3 }, 8), { ini: 6, fim: 8 });
  assert.deepEqual(F.ajustarCorte({ ini: 99, fim: 200 }, 8), { ini: 7.5, fim: 8 });
  assert.deepEqual(F.ajustarCorte({ ini: -1, fim: null }, NaN), { ini: 0, fim: 0 });
});

test('quem termina antes espera, e os dois recomeçam juntos', () => {
  const r = (p, e) => F.proximoLance({ prof: p == null ? null : { t: p, fim: 10 }, eu: { t: e, fim: 4 } });
  assert.deepEqual(r(3, 2), { pausarProf: false, pausarEu: false, recomecar: false });
  assert.deepEqual(r(3, 4), { pausarProf: false, pausarEu: true, recomecar: false });
  assert.deepEqual(r(10, 2), { pausarProf: true, pausarEu: false, recomecar: false });
  assert.equal(r(10, 3.97).recomecar, true);
  assert.deepEqual(r(null, 4), { pausarProf: false, pausarEu: false, recomecar: true });
});

test('nota diz só o que faltou', () => {
  assert.equal(F.textoDaNota(['Pegar', 'Girar'], new Set([0])), 'Filmagem: preciso acertar “Girar”.');
  assert.equal(F.textoDaNota(['Pegar'], new Set([0])), 'Filmagem: fiz todos os passos.');
});
