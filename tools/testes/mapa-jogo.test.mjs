import test from 'node:test';
import assert from 'node:assert/strict';
import { grafoJogo, partidas } from '../../public/js/regras/mapa-jogo.js';

const itens = [
  { tecnica:{ id:'A', nome:'Ataque', ligacoes:[
    { tipo:'defesa', id:'B' }, { tipo:'defesa', id:'antigo' }, { tipo:'defesa', id:'ausente' },
    { tipo:'continuacao', id:'A' }, { tipo:'continuacao', id:'C' }, { tipo:'variacao', id:'B' },
  ] }, nota:89, faixa:'forte', revisar:true },
  { tecnica:{ id:'B', nome:'Defesa', ligacoes:[{ tipo:'continuacao', id:'A' }] } },
  { tecnica:{ id:'C', nome:'Continuação' } },
];
const resolver = id => id === 'antigo' ? itens[1].tecnica : undefined;
const ids = lista => lista.map(n => n.tecnica.id);

test('mapa segue apenas vínculos válidos e mantém o nível e a revisão da técnica', () => {
  const nos = grafoJogo(itens, [], '2026-02-01', resolver);
  assert.deepEqual(nos.get('A'), { ...itens[0], eu:0, sofri:0, defesa:['B'], continuacao:['C'] });
  assert.deepEqual(nos.get('B').continuacao, ['A']);
  assert.deepEqual(nos.get('C').defesa, []);
  assert.deepEqual(partidas(nos,'eu'), []);
  assert.deepEqual(ids(partidas(nos,'todos')), ['A','C','B']);
});

test('mapa separa os lados do placar, prioriza recorrentes e desconsidera eventos futuros ou sem ligação', () => {
  const evento = tecnicaId => ({tecnicaId});
  const treinos = [
    { data:'2026-01-01' },
    { data:'2026-01-31', placar:{ eu:[evento('A'),evento('C'),evento('C')] } },
    { data:'2026-02-01', placar:{ sofri:[evento('antigo'),evento('B'),evento('B'),evento('A'),evento('ausente'),{}] } },
    { data:'2026-02-02', placar:{ eu:[evento('B')] } },
  ];
  const nos = grafoJogo(itens, treinos, '2026-02-01', resolver);
  assert.deepEqual(ids(partidas(nos,'eu')), ['C','A']);
  assert.deepEqual(ids(partidas(nos,'sofri')), ['B','A']);
  assert.deepEqual(ids(partidas(nos,'todos')), ['B','A','C']);
  assert.equal(nos.get('B').sofri, 3);
  assert.equal(nos.size, 3);
});

test('continuação antiga só complementa o mapa quando não há vínculo tipado para o mesmo alvo', () => {
  const copia = structuredClone(itens);
  copia[0].tecnica.continuacao = 'B';
  copia[2].tecnica.continuacao = 'antigo';
  const nos = grafoJogo(copia, [], '2026-02-01', resolver);
  assert.deepEqual(nos.get('A').continuacao, ['C']);
  assert.deepEqual(nos.get('C').continuacao, ['B']);
});
