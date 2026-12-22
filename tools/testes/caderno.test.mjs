import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../../public/js/regras/caderno.js';
import * as E from '../../public/js/nucleo/estado.js';
import { base } from '../../public/js/nucleo/dados.js';

Object.assign(base, JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url))));
base.tecnicaPorId ??= new Map(base.tecnicas.map((t) => [t.id, t]));
const nota = (id, data, extra = {}) => ({ id, data, texto: 'texto ' + id, tecnicaIds: ['S01'], criadoEm: data + 'T10:00:00Z', editadoEm: data + 'T10:00:00Z', ...extra });
const nova = () => { let s = null; E.iniciar({ carregar: () => null, salvar: (x) => { s = structuredClone(x); return true; } }); return () => s; };

test('normalizar tira lixo e corta texto longo', () => {
  const r = C.normalizarCaderno([nota('b', '2026-12-22'), nota('a', '2026-12-21', { tecnicaIds: ['S01', 'S01', 3] }), { id: 'x' }, nota('v', '2026-12-20', { texto: '  ' }), nota('l', '2026-12-23', { texto: 'x'.repeat(5000) })]);
  assert.deepEqual(r.map((n) => n.id), ['a', 'b', 'l']);
  assert.deepEqual(r[0].tecnicaIds, ['S01']);
  assert.equal(r[2].texto.length, C.MAX_TEXTO);
});

test('linha do tempo junta dúvidas dos treinos e busca sem acento e pelo nome da técnica', () => {
  const notas = [nota('a', '2026-12-20', { texto: 'Prender o braço' })], treinos = [{ id: 't', data: '2026-12-21', duvidas: 'E se ele abrir a base?', tecnicaIds: [] }, { id: 'u', data: '2026-12-22', duvidas: '' }];
  const nome = (id) => (id === 'S01' ? 'Barrigada (upa)' : '');
  assert.deepEqual(C.linhaDoTempo(notas, treinos, { nome }).map((x) => x.tipo), ['duvida', 'nota']);
  assert.deepEqual(C.linhaDoTempo(notas, treinos, { nome, busca: 'BRACO barrigada' }).map((x) => x.id), ['a']);
  assert.deepEqual(C.linhaDoTempo(notas, treinos, { nome, duvidas: true }).map((x) => x.id), ['t']);
});

test('treino e caderno: cria, acompanha a edição, esvazia e não toca no treino', () => {
  const salvo = nova();
  const t = E.salvarTreino({ data: '2026-12-22', tipos: ['aula'], tecnicaIds: ['S01'], naoFuncionouIds: [] });
  E.anotarTreino(t, ' Prender o braço ');
  assert.deepEqual([salvo().caderno.length, E.notaDoTreino(t.id).texto, E.notaDoTreino(t.id).tecnicaIds], [1, 'Prender o braço', ['S01']]);
  const n = E.notaDoTreino(t.id);
  E.salvarNota({ ...n, tecnicaIds: ['S01', 'S09'] });
  const t2 = E.salvarTreino({ ...t, data: '2026-12-21', tecnicaIds: ['S02'] });
  E.anotarTreino(t2, 'Prender o braço', ['S01']);
  assert.deepEqual([E.notaDoTreino(t.id).id, E.notaDoTreino(t.id).data, E.notaDoTreino(t.id).tecnicaIds], [n.id, '2026-12-21', ['S09', 'S02']]);
  E.excluirTreino(t.id);
  assert.equal(E.obter().caderno.length, 1);
  E.anotarTreino(t2, '');
  assert.equal(E.obter().caderno.length, 0);
  assert.ok(E.obter().excluidos[n.id]);
});

test('dois aparelhos: une, vale a edição mais nova e o apagado não volta', () => {
  const a = { atualizadoEm: '2026-12-22T09:00:00Z', caderno: [nota('a', '2026-12-20', { texto: 'nova', editadoEm: '2026-12-22T08:00:00Z' }), nota('c', '2026-12-21')] };
  const b = { atualizadoEm: '2026-12-22T10:00:00Z', caderno: [nota('a', '2026-12-20', { texto: 'velha' }), nota('b', '2026-12-22')], excluidos: { c: '2026-12-22T09:30:00Z' } };
  for (const m of [E.mesclar(a, b), E.mesclar(b, a)]) assert.deepEqual(m.caderno.map((n) => [n.id, n.texto]), [['a', 'nova'], ['b', 'texto b']]);
  // Aparelho com o app antigo não conhece o caderno: ele fica.
  const { caderno, ...antigo } = b;
  assert.equal(E.mesclar(a, { ...antigo, excluidos: {} }).caderno.length, 2);
});
