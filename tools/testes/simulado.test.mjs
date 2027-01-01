import { somarDias } from '../../public/js/nucleo/datas.js';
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
  const progresso = Object.fromEntries(roteiro.map((t) => [t.id, { tentativas: 1, perguntas: 5, acertos: 5, ultima: '2026-11-01', revisao: null, dominada: true }]));
  const estado = { config: { exame: { data: '2027-02-19', desde: '2026-12-01', dias: [0, 1, 2, 3, 4, 5, 6] } }, analises: [], progresso };
  const fraco = roteiro.at(-1).id;
  assert.notEqual(planoExame(estado, tecnicas, '2026-12-22').hoje.reforco[0].id, fraco);
  assert.equal(planoExame({ ...estado, jogos: { simulados: [sim(1, { [fraco]: 'travou' })] } }, tecnicas, '2026-12-22').hoje.reforco[0].id, fraco);
});

test('roleta: respeita o filtro, não repete a recente e varia os blocos', () => {
  const ids = Array.from({ length: 300 }, (_, i) => S.girar(tecnicas, [], 'tudo', i * 7919));
  assert.ok(ids.every((id) => porId.get(id).bloco <= 10));
  assert.equal(new Set(ids.map((id) => porId.get(id).bloco)).size, 10);
  const obrig = ids.filter((id) => porId.get(id).obrigatoria).length;
  assert.ok(obrig > 70 && obrig < 150);
  for (let i = 0; i < 40; i++) {
    assert.ok(porId.get(S.girar(tecnicas, [], 'obrigatorias', i * 13)).obrigatoria);
    assert.equal(S.girar(tecnicas, [sim(1, { S01: 'travou', S02: 'fez', S04: 'esqueceu' })], 'faltaram', i, ['S01']), 'S04');
  }
  assert.equal(S.girar(tecnicas, [], 'faltaram', 1), null);
});

test('giradas não empurram os simulados para fora nem aparecem como simulado', () => {
  const lista = [sim(1, { S01: 'fez' }), ...Array.from({ length: 80 }, (_, i) => ({ ...sim(i + 2, { S02: 'travou' }), roleta: true }))];
  const r = S.normalizarSimulados(lista);
  assert.equal(r.length, S.GUARDADOS + 1);
  assert.deepEqual(S.inteiros(r).map((s) => s.id), ['s1']);
  assert.equal(S.ultimos(r).get('S02').r, 'travou');
});

test('escrita de memória: guarda só a contagem, nunca o texto, e sobrevive à sincronia', () => {
  const item = { ...S.daEscrita('S01', 2, 4), texto: 'segredo' };
  assert.equal(item.r, 'travou');
  const m = E.mesclar({ atualizadoEm: '2026-12-22T09:00:00Z', jogos: { simulados: [{ ...sim(1, {}), itens: [item] }] } }, { atualizadoEm: '2026-12-22T10:00:00Z', jogos: { simulados: [sim(2, { S02: 'fez' })] } });
  assert.deepEqual(m.jogos.simulados[0].itens, [{ id: 'S01', r: 'travou', escrita: true, passos: [2, 4] }]);
  assert.deepEqual([S.daEscrita('S01', 4, 4).r, S.daEscrita('S01', 0, 4).r], ['fez', 'esqueceu']);
  // Contagem estragada vira resultado comum.
  for (const passos of [null, [5, 4], ['<b>', 4], [1.5, 4], [0, 0]])
    assert.deepEqual(S.normalizarSimulados([{ ...sim(1, {}), itens: [{ id: 'S01', r: 'travou', escrita: true, passos }] }])[0].itens, [{ id: 'S01', r: 'travou' }]);
  assert.deepEqual(S.ultimaEscrita(m.jogos.simulados, 'S01').passos, [2, 4]);
  assert.equal(S.ultimaEscrita(m.jogos.simulados, 'S02'), null);
});

test('escrever não prova que o corpo faz', () => {
  const escrita = (ts, id, n) => ({ ...sim(ts, {}), itens: [S.daEscrita(id, n, 4)] });
  const r = (...l) => S.ultimos(l).get('S01')?.r;
  assert.equal(r(sim(1, { S01: 'travou' }), escrita(2, 'S01', 4)), 'travou');
  assert.equal(r(escrita(1, 'S01', 4)), undefined);
  assert.equal(r(sim(1, { S01: 'fez' }), escrita(2, 'S01', 1)), 'travou');
  assert.equal(r(sim(1, { S01: 'fez' }), escrita(2, 'S01', 1), escrita(3, 'S01', 4)), 'fez');
  assert.equal(r(escrita(1, 'S01', 1), sim(2, { S01: 'fez' })), 'fez');
  assert.equal(S.placar([{ id: 'S01', r: 'fez' }, S.daEscrita('S02', 4, 4), S.daEscrita('S04', 1, 4)]), '1 de 1 feita inteira · 1 de 2 escritas sem faltar passo');
  assert.equal(S.textoEscrita(['A', 'B'], new Set([0])), 'De memória, faltou: “B”.');
});

test('preparação separa demonstração de escrita e respeita o roteiro', () => {
  const t = tecnicas.find(t => t.obrigatoria && t.bloco <= 10);
  const a = sim(1, {[t.id]:'travou'});
  const b = sim(2, {});
  b.itens = [S.daEscrita(t.id, 5, 5)];
  const r = S.preparacao(tecnicas, [a,b], [{id:t.id,tipo:'quiz'},{id:'inválida',tipo:'defesa'}]);
  assert.deepEqual([r.demonstradas,r.completas,r.completasObrigatorias],[1,0,0]);
  assert.deepEqual(r.reforcos,[{id:t.id,origem:'simulado'}]);
  assert.equal(S.preparacao(tecnicas,[b]).demonstradas,0);
  const c = sim(3, {[t.id]:'fez'});
  assert.equal(S.preparacao(tecnicas,[a,b,c]).completasObrigatorias,1);
});

test('personalizado mantém tamanhos, obrigatórias e revisão de falhas sem duplicação', () => {
  const t = tecnicas.find(t => !t.obrigatoria && t.bloco <= 10);
  const o = tecnicas.find(t => t.obrigatoria && t.bloco <= 10);
  const r = S.preparacao(tecnicas,[],[{id:t.id,tipo:'dificuldade'},{id:o.id,tipo:'quiz'}]);
  for (const [k,n] of Object.entries(S.TAMANHOS)) {
    assert.deepEqual(S.personalizado(tecnicas,[],k,1,[]),S.sortear(tecnicas,[],k,1));
    const ids = S.personalizado(tecnicas,[],k,2,r.reforcos);
    assert.ok(ids.includes(t.id) && ids.includes(o.id));
    assert.equal(new Set(ids).size,n);
    assert.equal(ids.filter(id=>porId.get(id).obrigatoria).length,{curto:2,medio:3,longo:6}[k]);
    assert.ok(ids.every(id=>porId.get(id).bloco<=10));
  }
});

test('simulado da semana: dez já feitas, a mais parada primeiro, e some quando é cumprido', () => {
  const hoje = '2027-01-06', roteiro = tecnicas.filter((t) => t.bloco <= 10), p = (ultima) => ({ tentativas: 1, aprovacoes: 1, acertos: 5, perguntas: 5, ultima, revisao: { etapa: 2, proxima: '2027-02-01' } });
  const progresso = Object.fromEntries(roteiro.slice(0, 14).map((t, i) => [t.id, p(`2026-12-${String(10 + i).padStart(2, '0')}`)])), e = { progresso, jogos: { simulados: [] } }, ids = roteiro.slice(0, 14).map((t) => t.id);
  assert.deepEqual(S.daSemana(e, tecnicas, hoje), { ids: ids.slice(0, 10), feito: false, dias: 27, diario: false });
  assert.equal(S.daSemana({ progresso: Object.fromEntries(Object.entries(progresso).slice(0, 4)) }, tecnicas, hoje), null, 'pouca técnica feita');
  assert.equal(S.daSemana({ ...e, pausas: { '2027-01-04': { ativa: true } } }, tecnicas, hoje), null);
  const itens = (l, r = 'fez') => l.map((id) => ({ id, r })), com = (simulados) => S.daSemana({ ...e, jogos: { simulados } }, tecnicas, hoje);
  const semana = com([{ id: 'a', ts: 1, data: '2027-01-04', itens: itens(ids.slice(0, 10)) }]);
  assert.equal(semana.feito, true);
  assert.deepEqual(semana.ids.slice(0, 4), ids.slice(10), 'as demonstradas vão para o fim da fila');
  assert.equal(com([{ id: 'a', ts: 1, data: '2027-01-03', itens: itens(ids.slice(0, 10)) }]).feito, false, 'o de domingo passado não vale para esta semana');
  assert.equal(com([{ id: 'a', ts: 1, data: '2027-01-05', itens: itens(ids.slice(0, 4)) }]).feito, false, 'encerrar com quatro não cumpre');
  assert.equal(com(ids.slice(0, 6).map((id, i) => ({ id: 'r' + i, ts: i, data: '2027-01-05', roleta: true, itens: itens([id]) }))).feito, false, 'roleta não é simulado');
  const todas = Object.fromEntries(roteiro.map((t) => [t.id, p('2026-12-10')])), reta = (dias, simulados = []) => S.daSemana({ progresso: todas, jogos: { simulados }, config: { exame: { data: somarDias(hoje, dias) } } }, tecnicas, hoje);
  assert.deepEqual([reta(20).ids.length, reta(20).diario, reta(7).ids.length, reta(7).diario, reta(0), reta(-1).diario], [20, false, 15, true, null, false]);
  assert.equal(reta(5, [{ id: 'a', ts: 1, data: '2027-01-05', itens: itens(ids) }]).feito, false, 'na reta final, o de ontem não vale para hoje');
  assert.equal(com([{ id: 'a', ts: 1, data: '2026-12-31', itens: itens([ids[13]], 'travou') }]).ids[0], ids[13], 'o que travou vem primeiro');
});
