import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from '../../public/js/regras/alem.js';
import { sorteador } from '../../public/js/nucleo/sorteio.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const E = await import('../../public/js/nucleo/estado.js');
const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/biblioteca.json', import.meta.url), 'utf8'));

test('corpo: dor manda em tudo e a sugestão acompanha sono e energia', () => {
  assert.equal(A.leituraDoCorpo({ sono: 2, energia: 2 }), null);
  for (let sono = 0; sono < 3; sono++) for (let energia = 0; energia < 3; energia++) {
    assert.equal(A.leituraDoCorpo({ sono, energia, dor: 2 }).tipo, 'parar');
    const ordem = ['leve', 'normal', 'forte'], sem = A.leituraDoCorpo({ sono, energia, dor: 0 }).tipo, com = A.leituraDoCorpo({ sono, energia, dor: 1 }).tipo;
    assert.ok(ordem.indexOf(com) <= ordem.indexOf(sem), 'incômodo nunca pede mais treino');
  }
  assert.equal(A.leituraDoCorpo({ sono: 0, energia: 0, dor: 0 }).tipo, 'leve');
  assert.equal(A.leituraDoCorpo({ sono: 2, energia: 2, dor: 0 }).tipo, 'forte');
});

test('relógio: soma das fases certa e nenhuma fase perdida', () => {
  const soma = (f) => f.reduce((s, x) => s + x.seg, 0);
  for (const r of A.RESPIRACOES) for (const m of [1, 3, 5]) assert.ok(Math.abs(soma(A.fasesRespiracao(r, m)) - m * 60) <= 9, r.id);
  for (const c of A.CIRCUITOS) for (const r of A.RITMOS) {
    const f = A.fasesCircuito(c, r.id);
    assert.equal(f.filter((x) => x.tipo === 'faz').length, r.voltas * c.itens.length);
    assert.notEqual(f.at(-1).tipo, 'descanso');
  }
  const f = A.fasesRola({ rounds: 5, minutos: 5, descanso: 60 });
  assert.equal(soma(f), 10 + 25 * 60 + 4 * 60);
  assert.deepEqual(A.fasesRola({ rounds: 1, minutos: 2, descanso: 60 }).map((x) => x.tipo), ['preparo', 'faz']);
  assert.equal(A.noInstante(f, 0).i, 0);
  assert.deepEqual([A.noInstante(f, 10000).i, A.noInstante(f, 10000).resta], [1, 300000]);
  assert.equal(A.noInstante(f, soma(f) * 1000).i, f.length);
});

test('outras lutas só apontam para técnicas que existem', () => {
  const ids = new Set(tecnicas.map((t) => t.id));
  for (const l of A.LUTAS) { for (const id of [...l.leva, ...l.pega]) assert.ok(ids.has(id), l.id + ' ' + id); assert.ok(!l.leva.some((id) => l.pega.includes(id)), l.id); }
});

test('decifre o nome: toda peça tem tradução e só uma opção é a certa', () => {
  for (const n of A.NOMES) for (const [p, t] of n.partes) assert.ok(t, `${n.nome}: ${p}`);
  assert.equal(new Set(A.NOMES.map(A.traducao)).size, A.NOMES.length, 'dois nomes com a mesma tradução confundem');
  for (let i = 0; i < 60; i++) {
    const r = A.rodadaNomes(sorteador(i));
    assert.equal(new Set(r.map((n) => n.nome)).size, 5);
    for (const n of r) assert.ok(new Set(n.opcoes).size === 4 && n.opcoes.includes(n.certa));
  }
});

test('além do tatame: guarda, junta dois aparelhos pela edição mais nova e não conta para nada', () => {
  const x = { dias: { '2026-12-20': { sono: 2, em: '2026-12-20T10:00:00Z' }, '2026-12-21': { sono: 1, em: '2026-12-21T10:00:00Z' } }, habito: { id: 'sono', em: '2026-12-20T10:00:00Z' }, planos: { lista: [{ se: 'a', entao: 'b' }], em: '2026-12-21T10:00:00Z' } };
  const y = { dias: { '2026-12-20': { sono: 0, dor: 1, em: '2026-12-20T12:00:00Z' } }, habito: { id: 'agua', em: '2026-12-21T10:00:00Z' }, planos: { lista: [], em: '2026-12-20T10:00:00Z' } };
  assert.deepEqual(A.juntarAlem(x, y), A.juntarAlem(y, x));
  const j = A.juntarAlem(x, y);
  assert.deepEqual([j.dias['2026-12-20'].sono, j.dias['2026-12-21'].sono, j.habito.id, j.planos.lista.length], [0, 1, 'agua', 1]);
  assert.deepEqual(A.normalizarAlem({ dias: { ontem: {}, '2026-12-20': { sono: 9, habito: 'voar', em: 'x' } }, habito: { id: 'voar' }, planos: { lista: [{ se: ' ', entao: 'b' }, 3] } }), { dias: { '2026-12-20': { em: 'x' } }, habito: null, planos: { lista: [], em: '' } });
  // Aparelho com o app antigo não conhece a área: ela fica.
  assert.equal(E.mesclar({ alem: x, atualizadoEm: '1' }, { atualizadoEm: '2' }).alem.planos.lista.length, 1);

  E.iniciarEstado?.();
  const antes = JSON.stringify([E.sequenciaDias(), E.resumoSemana()]);
  E.marcarDiaAlem('2026-12-28', { sono: 1 });
  E.marcarDiaAlem('2026-12-28', { habito: 'agua' });
  E.escolherHabito('agua');
  E.salvarPlanos([{ se: 'cansar', entao: 'respiro' }]);
  assert.deepEqual([E.obter().alem.dias['2026-12-28'].sono, E.obter().alem.dias['2026-12-28'].habito, E.obter().alem.habito.id], [1, 'agua', 'agua']);
  E.marcarDiaAlem('2026-12-28', { habito: null });
  assert.equal(E.obter().alem.dias['2026-12-28'].habito, undefined);
  assert.equal(JSON.stringify([E.sequenciaDias(), E.resumoSemana()]), antes);
});
