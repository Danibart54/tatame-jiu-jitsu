import test from 'node:test';
import assert from 'node:assert/strict';
import {
  custoSemanal,
  codigoValido,
  avaliarRitmo,
  refeicoesDaAula,
  compararRevisao,
  auditarAjuste,
} from '../../prato/src/regras/orcamento.ts';
import { estrategiaEvento, mapaDor } from '../../public/js/regras/preparacao.js';
import { horizontes } from '../../jornada/src/regras/ese.ts';

test('custo proporcional por kg e dúzia, sem descontar a despensa duas vezes', () => {
  const itens = [
    { nome: 'Feijão', gramas: 500 },
    { nome: 'Ovos', gramas: 290 },
    { nome: 'Leite', gramas: 350 },
  ];
  const c = custoSemanal(
    itens,
    { 'item:Feijão': '8,00', 'item:Ovos': '12', 'item:Leite': '-1' },
    new Set(['Ovos']),
  );
  assert.deepEqual(c, { semana: 10, dia: 10 / 7, mes: 300 / 7, comprar: 4, contados: 2 });
});
test('EAN e UPC rejeitam erros de digitação', () => {
  for (const codigo of ['4006381333931', '96385074', '036000291452']) assert.ok(codigoValido(codigo));
  for (const codigo of ['4006381333932', '00000000', 'x', '123456']) assert.ok(!codigoValido(codigo));
});
test('a revisão espera amostra e preserva as travas do plano', () => {
  assert.equal(avaliarRitmo(-0.4, 0, 9, 9), 'insuficiente');
  assert.equal(avaliarRitmo(-0.4, 0, 14, 12), 'parado');
  assert.equal(avaliarRitmo(-0.4, -0.8, 14, 13), 'rapido');
  assert.equal(auditarAjuste('rapido', 'perder', false, true), null);
  assert.equal(auditarAjuste('parado', 'manter', false, false), null);
  assert.equal(auditarAjuste('rapido', 'perder', false, false), 'rapido');
  assert.equal(compararRevisao([], []), null);
  assert.deepEqual(compararRevisao([1.1, 1, 1, 1, 2], [1, 1, 1, 1, 1]), { antes: 0.8, depois: 1 });
});
test('agenda não cria refeições extras', () => {
  const l = [
    {
      nome: 'Lanche',
      treino: 'antes',
      itens: [
        { p: 12, kcal: 130 },
        { p: 8, kcal: 80 },
      ],
    },
  ];
  assert.deepEqual(refeicoesDaAula('18:00', l), [
    { nome: 'Lanche', turno: 'antes', hora: '18:00', kcal: 210, p: 20 },
  ]);
  assert.deepEqual(refeicoesDaAula('', l), []);
});
test('relógio acompanha formato e duração oficiais', () => {
  assert.equal(estrategiaEvento('pressao', 6, 'pontos', 'leve').virada, 240);
  assert.match(estrategiaEvento('guardeiro', 4, 'finalizacao', 'leve').fechamento, /finalização/);
  assert.equal(estrategiaEvento('pressao', 0, 'pontos', 'leve'), null);
  assert.equal(estrategiaEvento('x', 5, 'pontos', 'leve'), null);
});
test('mapa por treino sem duplicar regiões ou ocultar registros sem localização', () => {
  const l = ['joelho e joelho, ombro', 'punho e pescoço', ''].map((dorLocal) => ({
    data: '2026-01-02',
    dor: 'sim',
    dorLocal,
    intensidade: 'forte',
  }));
  const x = mapaDor([...l, { ...l[0], data: '2025-01-01' }], '2026-01-01', '2026-01-31');
  assert.deepEqual(x, { total: 3, comDor: 3, fortes: 3, semLocal: 1, contagens: [1, 1, 0, 0, 1, 0, 1, 0] });
});
test('projeção para na meta nos dois sentidos', () => {
  assert.deepEqual(
    horizontes(75, -0.35, 73).map((x) => x.previsto),
    [73.5, 73, 73],
  );
  assert.equal(horizontes(70, 0.35, 71)[2].metade, 71);
  assert.deepEqual(horizontes(0, 1, 70), []);
});
