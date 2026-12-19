import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, tecnica } from '../../public/js/dados.js';
import { responderProfessor } from '../../public/js/professor-particular.js';

Object.assign(base, JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url))));
base.porId = new Map(base.tecnicas.map(t => [t.id, t]));
const data = '2026-04-30';
const responder = (pergunta, estado = {}, contexto) => responderProfessor(pergunta, estado, contexto, data);

test('professor usa o placar e o último quiz no período, sem alterar o diário', () => {
  const treino = (data, tecnicaId) => ({ data, placar: { sofri: [{ resultado: 'queda', tecnicaId }] } });
  const estado = {
    treinos: [treino('2026-03-31','Q06'), treino('2026-05-01','Q06'), treino('2026-04-01','Q07')],
    analises: [1, 3].map(acertos => ({ data, tecnicaId: 'NE08', acertos, total: 4, ts: acertos })),
  };
  const antes = structuredClone(estado);
  const r = responder('O que treinar hoje?', estado);
  assert.equal(r.contexto.id, 'NE08');
  assert.match(r.amostra, /1 vez em 1 treino/);
  assert.match(r.amostra, /3 de 4/);
  assert.deepEqual(estado, antes);
  assert.ok(responder('O que treinar hoje?').registro);
});

test('professor não duplica finalizações do placar e do rola', () => {
  const evento = { tipo: 'finalizacao_sofrida', tecnicaId: 'L01' };
  const rolas = { detalhes: [{ eventos: [evento] }] };
  const placar = { sofri: [{ resultado: 'finalizacao', tecnicaId: 'L01' }] };
  const r = responder('Sempre tomo americana nos 100 kg', { treinos: [{data, rolas, placar}, {data, rolas}] });
  assert.equal(r.contexto.id, 'S23');
  assert.match(r.amostra, /2 vezes em 2 treinos/);
  assert.match(responder('Como defender americana na montada?').texto, /não tem defesa/);
});

test('professor responde a perguntas de seguimento com as fichas vinculadas', () => {
  const { contexto } = responder('Estou tomando muito single leg');
  assert.equal(contexto.id, 'NE08');
  assert.deepEqual(responder('Passo a passo', {}, contexto).passos, tecnica('NE08').passos);
  assert.ok(responder('Erro comum', {}, contexto).texto.includes(tecnica('NE08').erro_comum));
  assert.equal(responder('E depois?', {}, contexto).contexto.id, 'NE03');
  const dupla = responder('Como defender double leg?');
  assert.equal(dupla.contexto.id, 'Q11');
  assert.equal(responder('Outra opção', {}, dupla.contexto).contexto.id, 'Q12');
  const ataque = responder('Como fazer triângulo?');
  assert.deepEqual(responder('Como defender?', {}, ataque.contexto).fontes.map(t => t.id), ['S17','S18']);
});

test('professor não improvisa uma técnica diante de dor ou de uma pergunta desconhecida', () => {
  const r = responder('Torci o joelho e sinto dor no single leg');
  assert.match(r.texto, /avaliação médica/);
  assert.equal(r.fontes, undefined);
  for (const q of ['???','xyzwq123']) assert.match(responder(q).texto, /Não encontrei/);
});
