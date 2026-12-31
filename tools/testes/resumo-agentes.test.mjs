import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregar, deArquivo, erros } from '../aluno.mjs';
import { somarDias } from '../../public/js/nucleo/datas.js';
import { base } from '../../public/js/nucleo/dados.js';
import { prioridadeAtual } from '../../public/js/regras/foco.js';
import { resumoParaAgentes } from '../../public/js/regras/resumo-agentes.js';

carregar();
const D = '2026-12-31', dia = (n) => somarDias(D, -n), SEGREDOS = ['segredo-a', 'segredo-b', 'segredo-c', 'segredo-d', 'segredo-e'];
const estado = {
  config: { exame: { data: somarDias(D, 20), desde: dia(5), dias: [1, 3] } }, perfil: { nome: SEGREDOS[0] }, progresso: { S04: { dominada: true, aprovacoes: 3 } }, caderno: [{ texto: SEGREDOS[1] }], alem: { dias: { [D]: { sono: 0, energia: 0, dor: 2 } } }, planos: {},
  treinos: Array.from({ length: 9 }, (_, i) => ({ id: 't' + i, data: dia(i), duracaoMin: '60', dor: 'sim', dorLocal: SEGREDOS[2], duvidas: SEGREDOS[3], naoFuncionouIds: ['P01'], placar: { eu: [{ resultado: 'raspagem', tecnicaId: 'R01' }], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G05' }] },
    rolas: { faixas: [''], dificuldades: ['Montada'], detalhes: [{ apelido: SEGREDOS[4], eventos: [{ tipo: 'perda' }, { tipo: 'passagem_sofrida' }, { tipo: 'finalizacao_sofrida', tecnicaId: 'G05' }] }] } })),
  analises: [{ tecnicaId: 'P01', acertos: 2, total: 5, data: dia(2), ts: 1 }, { tecnicaId: 'P02', acertos: 5, total: 5, data: dia(1), ts: 2 }, { tecnicaId: 'P03', acertos: 1, total: 5, data: dia(60), ts: 0 }],
};
test('resumo dos agentes: números certos e as mesmas regras da tela', () => {
  const r = resumoParaAgentes(estado, D);
  assert.deepEqual([r.treinos, r.preliminar, r.quiz.acerto, r.quiz.perguntas, r.quiz.fracas.map((x) => x.id)], [{ quantos: 9, minutos: 540, comPlacar: 9 }, false, 70, 10, ['P01']]);
  assert.deepEqual([r.rola.sofridas[0].vezes, r.rola.encaixadas[0].id, r.rola.naoSairam[0].vezes, r.exame.diasQueFaltam], [9, 'R01', 9, 20]);
  assert.equal(r.hoje.prioridade.id, prioridadeAtual(estado, base.tecnicas, D).id);
  assert.deepEqual(r.rola.antesDeSerFinalizado[0].sequencia, ['perda', 'passagem_sofrida']);
  assert.deepEqual([r.exame.obrigatorias.length, r.exame.blocos.length], [6, 10]);
});
test('resumo dos agentes: nenhum texto, data, dor ou nome sai', () => {
  const t = JSON.stringify(resumoParaAgentes(estado, D));
  for (const s of SEGREDOS) assert.ok(!t.includes(s), s);
  assert.ok(!/\d{4}-\d{2}/.test(t) && !/"(dor|dorLocal|sono|energia|apelido|motivo|acao|duvidas|caderno|perfil)"/.test(t));
  // Lista fechada: campo novo precisa entrar aqui e no ADR 020.
  assert.deepEqual(Object.keys(resumoParaAgentes(estado, D)), ['formato', 'periodoDias', 'preliminar', 'treinos', 'quiz', 'rola', 'exame', 'hoje']);
});
test('resumo dos agentes: vazio e estragado não derrubam, e backup errado é recusado', () => {
  for (const e of [{}, { treinos: null, analises: {}, config: { exame: 3, ciclo: 'x' } }, { treinos: [{ data: D }, null], analises: [{}] }]) assert.doesNotThrow(() => JSON.stringify(resumoParaAgentes(e, D)), JSON.stringify(e));
  assert.equal(deArquivo(JSON.stringify({ app: 'tatame', estado }), D).treinos.quantos, 9);
  assert.throws(() => deArquivo('{"app":"prato","estado":{"treinos":[]}}', D), /backup/);
});
test('sugestão: a conferência local acusa o que o servidor recusaria', () => {
  const boa = { agent: 'estrategista', kind: 'tecnica', target: 'S15', title: 'Treinar a defesa', reason: 'Três armlocks em 30 dias.' };
  assert.deepEqual(erros(boa), []);
  for (const ruim of [{ target: 'ZZ' }, { kind: 'plano' }, { title: 'x' }, { reason: 'https://x.test aqui' }, { agent: 'Eu' }, { kind: 'ciclo', target: 'S15' }, { reason: 'y'.repeat(241) }]) assert.ok(erros({ ...boa, ...ruim }).length, JSON.stringify(ruim));
  assert.ok(erros(null).length && erros({}).length);
});
test('os perfis que falam do aluno usam o resumo, e a chave nunca está no repositório', () => {
  for (const a of ['analista-jogo', 'analista-derrotas', 'estrategista', 'personalizador', 'preparador-competicao']) assert.match(readFileSync(new URL(`../../.claude/agents/${a}.md`, import.meta.url), 'utf8'), /tools\/aluno\.mjs resumo/, a);
});

import { acompanharTecnicas } from '../../public/js/regras/resumo-agentes.js';

test('aceite compara 14 dias por lado, exclui o próprio dia e distingue falta de dados de zero',()=>{
  const quiz=(n,acertos)=>({data:dia(n),tecnicaId:'P01',total:5,acertos});
  const aceite={alvo:'P01',dia:dia(15)};
  const e={analises:[quiz(30,5),quiz(29,0),quiz(16,0),quiz(15,5),quiz(14,4),quiz(1,5),quiz(0,0)],
    treinos:[{data:dia(13),plano:{tecnicaId:'P01',testou:'saiu'}},{data:dia(2),plano:{tecnicaId:'P01',testou:'nao'}}]};
  const itens=acompanharTecnicas(e,[aceite,aceite,{alvo:'P02',dia:dia(31)}],D);
  assert.equal(itens.length,1);
  const [r]=itens;
  assert.deepEqual([r.antes.percentual,r.depois.percentual,r.variacaoPontos,r.emCurso],[0,90,90,false]);
  assert.deepEqual([r.depois.treinos,r.depois.funcionou],[1,1]);
  assert.doesNotMatch(JSON.stringify(r),/\d{4}-\d{2}-\d{2}/);
  e.analises=[quiz(14,0),quiz(14,0)];
  const [sem]=acompanharTecnicas(e,[aceite],D);
  assert.deepEqual([sem.antes.percentual,sem.depois.percentual,sem.variacaoPontos],[null,0,null]);
});
