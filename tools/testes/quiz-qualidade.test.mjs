import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerCatalogo } from '../catalogo.mjs';
import { chutaveis, errosRaciocinio, resumo } from '../quiz-qualidade.mjs';
import { corrigir, escolher, montarPedido, podeHoje } from '../videos/prova-cega.mjs';
import { suspensas, versaoPergunta } from '../videos/evidencia.mjs';

const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url), 'utf8'));
// Catraca: só pode diminuir. Baixe o número quando um lote novo receber o selo.
const MAX_SEM_SELO = 102;

test('todo quiz com selo continua cobrando raciocínio e se apoia na ficha', () => {
  const catalogo = lerCatalogo(), porId = new Map(catalogo.map((t) => [t.id, t]));
  const comSelo = catalogo.filter((t) => t.quiz.entendimento);
  for (const t of comSelo) assert.deepEqual(errosRaciocinio(t.quiz.perguntas, t, porId), [], t.id);
  assert.ok(catalogo.length - comSelo.length <= MAX_SEM_SELO, 'uma técnica perdeu o selo de entendimento');
  for (const t of catalogo.filter((x) => x.obrigatoria)) assert.ok(t.quiz.entendimento, t.id + ': obrigatória sem selo');
});

test('quem não sabe jiu-jitsu não passa no quiz com selo pelas palavras', () => {
  const r = resumo(tecnicas);
  assert.ok(r.chuteComSelo <= 0.4, 'chute com selo: ' + r.chuteComSelo);
  assert.ok(r.chuteGeral <= 0.64, 'a base ficou mais fácil de chutar: ' + r.chuteGeral);
});

test('o antichute percebe quando a certa sempre tem o mesmo jeito', () => {
  const lista = Array.from({ length: 12 }, (_, i) => ({ id: 'T' + i, perguntas: [{ id: 'T' + i + '-1', correta: i % 4,
    alternativas: [0, 1, 2, 3].map((k) => (k === i % 4 ? 'controlar o quadril ' : 'puxar com força ') + 'abc'[k % 3] + i) }] }));
  assert.equal([...chutaveis(lista).values()].flat().length, 12);
});

const p = (n, extra) => ({ id: 'X01-Q' + n, tipo: 'erro', enunciado: 'Situação ' + n, alternativas: ['a' + n, 'b' + n, 'c' + n, 'd' + n], correta: 1, ...extra });
const t = { id: 'X01', bloco: 1, posicao_partida: 'Montada', perguntas: [1, 2, 3, 4, 5, 6].map((n) => p(n)) };

test('prova cega não leva o gabarito e só volta pergunta nova ou editada', () => {
  const itens = escolher([t], {});
  assert.equal(itens.length, 6);
  const texto = JSON.stringify(montarPedido(itens));
  assert.doesNotMatch(texto, /correta|explicac/);
  const enviados = JSON.parse(montarPedido(itens).contents[0].parts[0].text).prova;
  const certa = enviados[0].alternativas.indexOf('b1');
  const r = corrigir([{ i: 0, resposta: certa, tambem: -1 }, { i: 1, resposta: enviados[1].alternativas.indexOf('b2'), tambem: enviados[1].alternativas.indexOf('a2') },
    { i: 2, resposta: enviados[2].alternativas.indexOf('d3'), tambem: -1 }, { i: 99, resposta: 0, tambem: -1 }, { i: 3, resposta: 7, tambem: -1 }], itens, '2026-12-25');
  assert.deepEqual(Object.entries(r).map(([k, v]) => k + v.estado), ['X01-Q1confere', 'X01-Q2ambigua', 'X01-Q3diverge']);
  assert.doesNotMatch(JSON.stringify(r), /Situação|"[abcd]\d"/);
  assert.deepEqual(escolher([t], r).map((x) => x.p.id), ['X01-Q4', 'X01-Q5', 'X01-Q6']);
  const editada = { ...t, perguntas: [p(1, { enunciado: 'Outro texto' })] };
  assert.equal(escolher([editada], r).length, 1);
});

test('pergunta reprovada sai do app, sem deixar menos de cinco, até ser editada ou mantida', () => {
  const reg = Object.fromEntries(t.perguntas.map((q) => [q.id, { versao: versaoPergunta('X01', q), estado: 'diverge' }]));
  assert.deepEqual([...suspensas('X01', t.perguntas, reg)], ['X01-Q1']);
  assert.deepEqual([...suspensas('X01', t.perguntas, reg, new Set(['X01-Q1']))], ['X01-Q2']);
  assert.equal(suspensas('X01', t.perguntas.map((q) => ({ ...q, enunciado: 'novo ' + q.id })), reg).size, 0);
});

test('só um pedido de prova por dia, mesmo quando falha', () => {
  const agora = Date.parse('2026-12-25T18:00:00Z');
  assert.equal(podeHoje([{ id: 'abcdefghijk', em: agora }], agora), true);
  assert.equal(podeHoje([{ id: 'prova-cega', em: agora - 3600000, estado: 503 }], agora), false);
  assert.equal(podeHoje([{ id: 'prova-cega', em: agora - 86400000 }], agora), true);
});
