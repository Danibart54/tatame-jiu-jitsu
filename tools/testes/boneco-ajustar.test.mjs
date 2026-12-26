// O editor de receitas troca só o quadro pedido e recusa pedido torto.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ajustar } from '../boneco/ajustar.mjs';

const texto = readFileSync(new URL('../../data/boneco/movimentos.json', import.meta.url), 'utf8'), antes = JSON.parse(texto);
const quadro = { ...antes.S06.quadros[1], destaque: ['voce.tronco'] }, fontes = ['https://a.example/1', 'https://b.example/2'];

test('ajustar troca o quadro e as fontes e preserva o resto do arquivo', () => {
  const novo = ajustar(texto, { S06: { q1: quadro, fontes, camera: [10, 20] }, S03: { x0: antes.S03.erro[0] } }), depois = JSON.parse(novo);
  assert.deepEqual(depois.S06.quadros[1], quadro);
  assert.deepEqual(depois.S06.fontes, fontes);
  assert.deepEqual(depois.S06.camera, [10, 20]);
  assert.deepEqual(depois.S06.erro, antes.S06.erro);
  assert.deepEqual({ ...depois, S06: 0 }, { ...antes, S06: 0 });
  assert.equal(novo.includes('\r\n'), texto.includes('\r\n'));
  assert.equal(ajustar(novo, { S06: { fontes } }), novo, 'repetir o mesmo pedido não muda nada');
});

test('ajustar recusa quadro que não existe, técnica sem boneco, câmera torta e fonte única', () => {
  assert.throws(() => ajustar(texto, { S06: { q9: quadro } }), /inexistente/);
  assert.throws(() => ajustar(texto, { ZZ1: { q0: quadro } }), /sem boneco/);
  assert.throws(() => ajustar(texto, { S06: { camera: [1] } }), /câmera/);
  assert.throws(() => ajustar(texto, { S06: { fontes: [fontes[0], fontes[0]] } }), /duas páginas/);
});
