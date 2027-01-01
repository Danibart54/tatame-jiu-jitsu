import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conferencias, devida, INTERVALO, JANELA, POR_DIA } from '../../public/js/regras/manutencao.js';
import { planoExame, REFORCO_DIA } from '../../public/js/regras/exame.js';
import { deChave, somarDias } from '../../public/js/nucleo/datas.js';
import { DESCANSO } from '../../public/js/regras/descanso.js';
import { base } from '../../public/js/nucleo/dados.js';
import * as E from '../../public/js/nucleo/estado.js';
import { selecaoDoDia } from '../../public/js/regras/dia.js';

const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url)));
const roteiro = tecnicas.filter((t) => t.bloco <= 10), obrigatorias = roteiro.filter((t) => t.obrigatoria);
const exame = '2027-04-30';
const boa = (ultima) => ({ tentativas: 4, perguntas: 20, acertos: 20, aprovacoes: 4, dominada: true, revisao: null, ultima, dominadaEm: ultima });
const todas = (ultima) => Object.fromEntries(roteiro.map((t) => [t.id, boa(ultima)]));
const comExame = (progresso, mais = {}) => ({ config: { exame: { data: exame, desde: '2026-12-27', dias: [0, 1, 2, 3, 4, 5, 6] } }, analises: [], progresso, ...mais });

test('volta 45 dias depois da última prova, só se dominada', () => {
  assert.equal(devida(boa('2027-01-01'), somarDias('2027-01-01', INTERVALO - 1)), false);
  assert.equal(devida(boa('2027-01-01'), somarDias('2027-01-01', INTERVALO)), true);
  assert.equal(devida({ ...boa('2026-01-01'), dominada: false }, '2027-01-01'), false);
  assert.equal(devida(undefined, '2027-01-01'), false);
  // Estado antigo ou estragado: sem data de prova que valha, confere.
  assert.equal(devida({ dominada: true, ultima: 'ontem' }, '2027-01-01'), true);
  assert.equal(devida({ dominada: true, dominadaEm: '2026-12-30' }, '2027-01-01'), false);
});

test('perto do exame: uma prova entre 21 e 11 dias antes, nunca antes dos 30 de descanso', () => {
  const abre = somarDias(exame, -JANELA.abre), fecha = somarDias(exame, -JANELA.fecha), ontem = somarDias(abre, -1);
  assert.equal(devida(boa(somarDias(ontem, -3)), ontem, exame), false);
  assert.equal(devida(boa(ontem), abre, exame), false, 'passou ontem: descansa');
  assert.equal(devida(boa(somarDias(abre, -DESCANSO)), abre, exame), true);
  assert.equal(devida(boa(abre), fecha, exame), false, 'já provou dentro da janela');
  assert.equal(devida(boa(somarDias(fecha, -DESCANSO)), fecha, exame), true);
  assert.equal(devida(boa('2026-01-01'), somarDias(fecha, 1), exame), false);
});

test('no máximo duas por dia, a mais antiga primeiro, e o dia não cresce', () => {
  const p = todas('2026-11-01'); p.S04 = boa('2026-10-01');
  assert.deepEqual(conferencias({ progresso: p }, tecnicas, '2027-01-01').length, POR_DIA);
  assert.equal(conferencias({ progresso: p }, tecnicas, '2027-01-01')[0].id, 'S04');
  p.S04.ultima = p.S01.ultima = '2027-01-01';
  assert.deepEqual(conferencias({ progresso: p }, tecnicas, '2027-01-01'), []);
});

test('plano do exame: ocupa a vaga do reforço, respeita dia livre e semana em pausa', () => {
  const dia = '2027-01-20', h = planoExame(comExame(todas('2026-11-01')), tecnicas, dia).hoje;
  assert.equal(h.conferir.length, POR_DIA);
  assert.equal(h.fila.length, REFORCO_DIA);
  assert.equal(new Set(h.fila).size, h.fila.length);
  assert.equal(planoExame(comExame(todas('2026-11-01'), { pausas: { '2027-01-18': { ativa: true } } }), tecnicas, dia).hoje.conferir.length, 0);
  const livre = comExame(todas('2026-11-01')); livre.config.exame.dias = [(deChave(dia).getDay() + 1) % 7];
  assert.equal(planoExame(livre, tecnicas, dia).hoje.conferir.length, 0);
});

test('quem cumpre o plano chega ao exame com as seis provadas há pouco, sem pico', () => {
  const e = comExame(todas('2026-12-26')); let pior = 0, provas = 0;
  for (let d = '2026-12-27'; d < exame; d = somarDias(d, 1)) {
    const h = planoExame(e, tecnicas, d).hoje;
    pior = Math.max(pior, h.fila.length); provas += h.conferir.length;
    for (const t of h.conferir) e.progresso[t.id].ultima = d;
    assert.equal(planoExame(e, tecnicas, d).hoje.conferir.length <= POR_DIA - h.conferir.length, true);
  }
  assert.ok(pior <= REFORCO_DIA);
  assert.ok(provas <= 24, 'conferências: ' + provas);
  for (const t of obrigatorias) assert.ok(e.progresso[t.id].ultima >= somarDias(exame, -JANELA.fecha - DESCANSO), t.id);
});

test('quiz de verdade: passar adia, errar traz de volta amanhã, sem exame aparece em Hoje', () => {
  Object.assign(base, { tecnicas, porId: new Map(tecnicas.map((t) => [t.id, t])) });
  E.iniciar({ carregar: () => null, salvar() {} });
  const e = E.obter(); e.progresso.S01 = boa('2026-01-01'); e.progresso.S02 = boa('2026-01-01');
  const motivos = () => { const s = selecaoDoDia(null); return [s.destaque.id, ...s.sugestoes.filter((x) => x.motivo === 'Conferir se ainda lembra').map((x) => x.id)]; };
  assert.ok(motivos().some((id) => ['S01', 'S02'].includes(id)));
  E.registrarAnalise({ tecnicaId: 'S01', acertos: 5, total: 5, modo: 'exame' });
  assert.equal(E.obter().progresso.S01.dominada, true);
  assert.equal(E.obter().progresso.S01.revisao, null);
  const r = E.registrarAnalise({ tecnicaId: 'S02', acertos: 2, total: 5, modo: 'exame' });
  assert.equal(E.obter().progresso.S02.dominada, false);
  assert.equal(E.obter().progresso.S02.revisao.etapa, 1);
  assert.ok(JSON.stringify(r).includes('volta para refazer amanhã'));
  assert.deepEqual(conferencias(E.obter(), tecnicas, E.obter().progresso.S01.ultima), []);
});
