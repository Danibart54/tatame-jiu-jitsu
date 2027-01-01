// Pedido do dono (01/01/2027): passou com 4 acertos, o quiz não aparece por 30 dias e a técnica conta como feita.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarBase, base } from '../../public/js/nucleo/dados.js';
import { hoje, somarDias } from '../../public/js/nucleo/datas.js';
import * as E from '../../public/js/nucleo/estado.js';
import { avancar, iniciarSessao } from '../../public/js/nucleo/sessao.js';
import { filaPreAula, selecaoDoDia } from '../../public/js/regras/dia.js';
import { descansa, DESCANSO, feita } from '../../public/js/regras/descanso.js';
import { resumoParaAgentes } from '../../public/js/regras/resumo-agentes.js';
import { cicloAtivo, montarCiclo } from '../../public/js/regras/ciclo.js';

globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL('../../public/' + u, import.meta.url), 'utf8')) });
await carregarBase('');
const novo = () => E.iniciar({ carregar: () => null, salvar() {} }), passar = (id, acertos = 4) => E.registrarAnalise({ tecnicaId: id, acertos, total: 5, modo: 'avulsa' });

test('4 de 5 basta: está feita, descansa 30 dias e volta uma vez', () => {
  novo(); passar('S01'); passar('S02', 3);
  assert.deepEqual([E.feita('S01'), E.feita('S02')], [true, false]);
  assert.equal(E.descansaAte('S01'), somarDias(hoje(), DESCANSO));
  assert.deepEqual(E.revisoesPendentes(somarDias(hoje(), 29)), ['S02']);
  assert.ok(E.revisoesPendentes(somarDias(hoje(), 30)).includes('S01'));
  assert.deepEqual([descansa(undefined, hoje()), feita(undefined), descansa({ dominada: true }, hoje())], [false, false, false]);
});

test('nada que o app escolhe sozinho traz o quiz que descansa', () => {
  novo();
  const ids = base.tecnicas.filter((t) => t.bloco <= 3).map((t) => t.id); ids.forEach((id) => passar(id));
  const d = somarDias(hoje(), 1), s = selecaoDoDia(null, d), sorteios = new Set();
  assert.ok(![s.destaque.id, ...s.fila, ...filaPreAula(null, 7, d)].some((id) => ids.includes(id)));
  for (let i = 0; i < 80; i++) sorteios.add(iniciarSessao('desafio'));
  assert.ok(sorteios.size > 20 && ![...sorteios].some((id) => ids.includes(id)));
  assert.equal(iniciarSessao('revisao-aleatoria'), null, 'tudo o que foi estudado descansa');
  assert.equal(iniciarSessao('avulsa', { tecnicaId: ids[0] }), ids[0], 'quem escolhe a técnica pode refazer');
});

test('a trilha pula o que já está feito', () => {
  novo();
  const tr = base.trilhas.sequencia.find((t) => t.ids.length >= 4); passar(tr.ids[1]); passar(tr.ids[2]);
  iniciarSessao('trilha', { trilhaId: tr.id, indice: 0 });
  assert.equal(avancar(), tr.ids[3]);
});

test('o exame e os blocos contam o que passou; no ciclo, o quiz feito não é pedido de novo', () => {
  novo(); base.tecnicas.filter((t) => t.obrigatoria).forEach((t) => passar(t.id, 5));
  const pr = E.prontidaoExame();
  assert.deepEqual([pr.faltam.length, pr.feitas, pr.pronto], [0, 6, true]);
  assert.equal(E.dominioPorBloco().reduce((n, b) => n + b.feitas, 0), 6);
  const ids = montarCiclo(E.obter(), base.tecnicas, 'saidas'), d = somarDias(hoje(), 3), c = cicloAtivo({ ...E.obter(), config: { ciclo: { tema: 'saidas', desde: d, ids } } }, base.tecnicas, d);
  assert.ok(c.itens.filter((x) => E.feita(x.id)).length >= 4 && c.itens.every((x) => x.quiz === E.feita(x.id)));
});

test('o que foi agendado em 1, 3 e 7 dias entra na regra nova, sem perder nada e sem mudar de novo', () => {
  const a = (id, data, acertos) => ({ id: id + data, data, ts: Date.parse(data), tecnicaId: id, acertos, total: 5, aprovada: acertos >= 4 });
  const p = (ultima, etapa, proxima, mais = {}) => ({ tentativas: 2, aprovacoes: 1, acertos: 8, perguntas: 10, ultima, revisao: { etapa, proxima }, dominada: false, ...mais });
  const velho = { versao: 2, analises: [a('S01', '2026-12-20', 5), a('S02', '2026-12-20', 2)], progresso: { S01: p('2026-12-20', 1, '2026-12-21'), S02: p('2026-12-20', 1, '2026-12-21'), S04: p('2026-12-18', 3, '2026-12-25'), S08: { tentativas: 4, aprovacoes: 4, acertos: 20, perguntas: 20, ultima: '2026-12-10', revisao: null, dominada: true } } };
  const e = E.migrar(velho);
  assert.deepEqual(e.progresso.S01.revisao, { etapa: 2, proxima: '2027-01-19' });
  assert.deepEqual(e.progresso.S02.revisao, { etapa: 1, proxima: '2026-12-21' }, 'errou: continua para refazer');
  assert.deepEqual(e.progresso.S04.revisao, { etapa: 2, proxima: '2027-01-17' });
  assert.deepEqual(e.progresso.S08, velho.progresso.S08);
  assert.deepEqual(E.migrar(e).progresso, e.progresso);
  assert.deepEqual(E.mesclar(e, velho).progresso, e.progresso, 'aparelho com versão antiga não traz a regra velha de volta');
});

test('o resumo dos agentes usa a regra nova mesmo com a cópia antiga no servidor', () => {
  const ids = base.tecnicas.slice(0, 5).map((t) => t.id), analises = ids.map((id, i) => ({ id: 'a' + i, data: '2026-12-28', ts: i, tecnicaId: id, acertos: i ? 5 : 2, total: 5, aprovada: i > 0 }));
  const progresso = Object.fromEntries(ids.map((id, i) => [id, { tentativas: 1, aprovacoes: i ? 1 : 0, acertos: i ? 5 : 2, perguntas: 5, ultima: '2026-12-28', revisao: { etapa: 1, proxima: '2026-12-29' }, dominada: false }])), antes = JSON.stringify(progresso);
  assert.equal(resumoParaAgentes({ analises, progresso, treinos: [] }, '2027-01-01').quiz.revisoesVencidas, 1);
  assert.equal(JSON.stringify(progresso), antes, 'só lê');
});
