import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const R = await import('../../public/js/rascunho-treino.js');
const { base } = await import('../../public/js/dados.js');
const E = await import('../../public/js/estado.js');
const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url)));
Object.assign(base, { tecnicas, porId: new Map(tecnicas.map(t => [t.id, t])) });
const registro = (data, extra = {}) => ({ dados: { data, duvidas: 'x', ...extra }, base: '{}', editadoEm: null, em: new Date().toISOString() });

test('o rascunho do dia volta, acompanha a mudança de data e some ao apagar', () => {
  const chave = R.novaChave();
  R.guardarRascunho(chave, registro('2026-12-10'));
  assert.equal(R.rascunhoNovo('2026-12-10').chave, chave);
  assert.deepEqual([...R.diasComRascunho()], ['2026-12-10']);
  R.guardarRascunho(chave, registro('2026-12-12'));
  assert.equal(R.rascunhoNovo('2026-12-10'), null);
  assert.equal(R.rascunhoNovo('2026-12-12').dados.duvidas, 'x');
  R.apagarRascunho(chave);
  assert.equal(R.rascunhoNovo('2026-12-12'), null);
  assert.equal(mem.size, 0);
});

test('edição não salva fica no treino e não aparece como treino novo; dado estragado é ignorado', () => {
  R.guardarRascunho('id-1', registro('2026-12-10'));
  assert.equal(R.rascunhoDoTreino('id-1').dados.data, '2026-12-10');
  assert.equal(R.rascunhoNovo('2026-12-10'), null);
  assert.equal(R.diasComRascunho().size, 0);
  mem.set('tatame.treino.rascunhos', '{"id-1":{"dados":null},"novo-a":7}');
  assert.equal(R.rascunhoDoTreino('id-1'), null);
  assert.equal(R.diasComRascunho().size, 0);
  mem.set('tatame.treino.rascunhos', 'quebrado');
  assert.equal(R.rascunhoNovo('2026-12-10'), null);
});

test('mudar o treino de dia move o mesmo registro e não reinicia revisões já em andamento', () => {
  E.iniciar({ carregar: () => null, salvar() {} });
  const t = E.salvarTreino({ data: '2026-12-10', tipos: ['aula'], tecnicaIds: [], naoFuncionouIds: ['G05'] });
  const andamento = { etapa: 3, proxima: '2026-12-30' };
  E.obter().progresso.G05.revisao = { ...andamento };
  E.salvarTreino({ ...t, data: '2026-12-12' });
  assert.deepEqual(E.obter().treinos.map(x => [x.id, x.data]), [[t.id, '2026-12-12']]);
  assert.equal(E.treinosDoDia('2026-12-10').length, 0);
  assert.deepEqual(E.obter().progresso.G05.revisao, andamento);
  E.salvarTreino({ ...t, data: '2026-12-12', naoFuncionouIds: ['G05', 'G06'] });
  assert.equal(E.obter().progresso.G06.revisao.etapa, 1);
  assert.deepEqual(E.obter().progresso.G05.revisao, andamento);
});
