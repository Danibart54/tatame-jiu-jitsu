import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, carregarPerguntas, prepararQuiz } from '../../public/js/nucleo/dados.js';

const ler = url => JSON.parse(readFileSync(new URL('../../public/' + url, import.meta.url)));
function iniciar(t) {
  Object.assign(base, ler('data/biblioteca.json'));
  base.porId = new Map(base.tecnicas.map(x => [x.id, x]));
  return t.mock.method(globalThis, 'fetch', async url => Response.json(ler(url)));
}

test('os pacotes recompõem o catálogo integral sem perder perguntas nem repetir downloads', async t => {
  const fetch = iniciar(t);
  const integral = ler('data/tecnicas.json');
  assert.equal(base.tecnicas.length, integral.tecnicas.length);
  assert.ok(base.tecnicas.every(x => !x.perguntas));
  await Promise.all([carregarPerguntas(base.tecnicas), carregarPerguntas(base.tecnicas)]);
  await carregarPerguntas(base.tecnicas);
  assert.equal(fetch.mock.callCount(), new Set(base.tecnicas.map(x => x.pacote)).size);
  base.tecnicas.forEach(({ pacote, ...ficha }, i) => assert.deepEqual(ficha, integral.tecnicas[i], ficha.id));
});

test('falha ou versão incompatível permite nova tentativa sem anexar pacote parcial', async t => {
  const fetch = iniciar(t);
  const ficha = base.tecnicas[0];
  const grupo = base.tecnicas.filter(x => x.pacote === ficha.pacote);
  fetch.mock.mockImplementationOnce(async () => new Response(null, {status:503}));
  fetch.mock.mockImplementationOnce(async url => Response.json({...ler(url), versao:'antiga'}), 1);
  fetch.mock.mockImplementationOnce(async url => {
    const banco = ler(url);
    delete banco.perguntas[grupo.at(-1).id];
    return Response.json(banco);
  }, 2);
  for (let i=0; i<3; i++) {
    await assert.rejects(prepararQuiz(ficha, false));
    assert.ok(grupo.every(x => !x.perguntas));
  }
  await prepararQuiz(ficha, false);
  assert.ok(grupo.every(x => x.perguntas));
});

test('revisão final inclui técnicas ligadas de outros pacotes', async t => {
  const fetch = iniciar(t);
  const ficha = base.tecnicas.find(x => x.conexoes.some(id => base.porId.get(id)?.pacote !== x.pacote && base.porId.has(id)));
  await prepararQuiz(ficha, false);
  assert.equal(fetch.mock.callCount(), 1);
  await prepararQuiz(ficha, true);
  assert.ok(fetch.mock.callCount() > 1);
  assert.ok(ficha.conexoes.every(id => base.porId.get(id)?.perguntas));
});
