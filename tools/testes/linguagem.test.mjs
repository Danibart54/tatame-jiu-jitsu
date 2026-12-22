import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, buscar } from '../../public/js/nucleo/dados.js';
import { interpretar } from '../../public/js/nucleo/linguagem.js';

Object.assign(base, JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url))));
const ids = (q, limite) => buscar(q, limite).map(t => t.id);

test('perguntas do treino priorizam a resposta ao ataque, com referência à técnica de origem', () => {
  for (const [q, ataque, alvos] of [
    ['Como sair quando alguém pega minha perna?', 'Q07', ['NE08']],
    ['Estou tomando muito single leg. O que preciso melhorar?', 'Q07', ['NE08']],
    ['Sempre tomo americana nos 100kg.', 'L01', ['S23']],
    ['O que fazer quando estou quase tomando um triângulo?', 'G05', ['S17','S18']],
    ['Como defender a queda de duas pernas?', 'Q06', ['Q11','Q12']],
    ['Como escapar do arm-bar da guarda?', 'G02', ['S15']],
    ['Como sair da chave de braço na montada?', 'M07', ['S16']],
  ]) {
    assert.equal(interpretar(q).intencao, 'defesa', q);
    assert.deepEqual(interpretar(q).ataques, [ataque], q);
    assert.deepEqual(ids(q), alvos, q);
  }
});

test('distingue a passagem da retenção, ataque e defesa indisponível', () => {
  const q = 'Como passar a guarda de alguém mais pesado?';
  assert.equal(interpretar(q).intencao, 'passagem');
  assert.deepEqual(ids(q, 4), ['P03','P06','P07','P09']);
  assert.deepEqual(ids('Como evitar que passem minha guarda?'), ['P18','P19','P20']);
  assert.deepEqual(ids('Como passar a half guard?', 2), ['P09','P10']);
  assert.deepEqual(ids('Como aplicar a americana na montada?', 1), ['M06']);
  assert.deepEqual(ids('Como defender a americana da montada?'), []);
  assert.deepEqual(ids('Como sair do Ezequiel?'), []);
  assert.deepEqual(ids('pergunta sem correspondência no catálogo'), []);
});

test('busca literal mantém a ficha correta em primeiro lugar em todo o catálogo', () => {
  for (const t of base.tecnicas) assert.equal(ids(t.nome, 1)[0], t.id, t.nome);
});
