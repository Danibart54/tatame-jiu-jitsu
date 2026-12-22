import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../public/js/regras/simulado.js';
import * as E from '../../public/js/nucleo/estado.js';
import { planoExame } from '../../public/js/regras/exame.js';

const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url)));
const porId = new Map(tecnicas.map((t) => [t.id, t]));
const sim = (ts, itens) => ({ id: 's' + ts, ts, data: '2026-12-22', itens: Object.entries(itens).map(([id, r]) => ({ id, r })) });

test('sorteio: tamanho certo, sem repetir, só do roteiro, com obrigatórias e blocos variados', () => {
  for (const [k, total] of Object.entries(S.TAMANHOS)) for (let i = 0; i < 30; i++) {
    const ids = S.sortear(tecnicas, [], k, i * 7919), ts = ids.map((id) => porId.get(id));
    assert.equal(new Set(ids).size, total);
    assert.ok(ts.every((t) => t.bloco <= 10));
    assert.equal(ts.filter((t) => t.obrigatoria).length, { curto: 2, medio: 3, longo: 6 }[k]);
    const porBloco = Object.values(Object.groupBy(ts.filter((t) => !t.obrigatoria), (t) => t.bloco)).map((l) => l.length);
    assert.ok(Math.max(...porBloco) <= 2);
  }
});

test('sorteio: em 25 simulados completos quase todo o roteiro cai, o que nunca caiu vem antes', () => {
  const feitos = [];
  for (let i = 1; i <= 25; i++) feitos.push(sim(i, Object.fromEntries(S.sortear(tecnicas, feitos, 'longo', i * 7919).map((id) => [id, 'fez']))));
  const c = S.cobertura(feitos, tecnicas);
  assert.equal(c.vistas, c.total);
});

test('faltaram: vale o último resultado, esquecida antes de travada', () => {
  const l = S.faltaram([sim(1, { S01: 'esqueceu', S02: 'travou', S04: 'travou' }), sim(2, { S04: 'fez', D05: 'esqueceu' })], tecnicas).map((t) => t.id);
  assert.deepEqual(l, ['D05', 'S01', 'S02']);
});

test('estado: simulados se juntam entre aparelhos e lixo sai', () => {
  const de = (em, lista) => ({ atualizadoEm: em, jogos: { simulados: lista } });
  const a = de('2026-12-22T09:00:00Z', [sim(1, { S01: 'fez' }), { id: 'x', ts: 3, data: 'd', itens: [{ id: 'S01', r: 'nada' }] }]), b = de('2026-12-22T10:00:00Z', [sim(2, { S02: 'travou' })]);
  for (const m of [E.mesclar(a, b), E.mesclar(b, a)]) assert.deepEqual(m.jogos.simulados.map((s) => s.id), ['s1', 's2']);
});

test('plano do exame: o que travou no simulado abre o reforço', () => {
  const roteiro = tecnicas.filter((t) => t.bloco <= 10);
  const progresso = Object.fromEntries(roteiro.map((t) => [t.id, { tentativas: 1, perguntas: 5, acertos: 5, ultima: '2026-12-01', revisao: null, dominada: true }]));
  const estado = { config: { exame: { data: '2027-02-19', desde: '2026-12-01', dias: [0, 1, 2, 3, 4, 5, 6] } }, analises: [], progresso };
  const fraco = roteiro.at(-1).id;
  assert.notEqual(planoExame(estado, tecnicas, '2026-12-22').hoje.reforco[0].id, fraco);
  assert.equal(planoExame({ ...estado, jogos: { simulados: [sim(1, { [fraco]: 'travou' })] } }, tecnicas, '2026-12-22').hoje.reforco[0].id, fraco);
});
