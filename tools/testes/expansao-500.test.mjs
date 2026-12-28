import test from 'node:test';
import assert from 'node:assert/strict';
import { conferir, fontes, plano } from '../expansao-500.mjs';

const f = fontes();
const mudar = (fn) => { const p = structuredClone(plano()); fn(p); return conferir(p, f).join('\n'); };

test('a lista fecha em 500, sem repetir técnica e com destino para todo guia', () => {
  assert.deepEqual(conferir(plano(), f), []);
});

test('a conferência barra nome repetido, roteiro do exame, guia esquecido e conta errada', () => {
  assert.match(mudar((p) => { p.candidatas.find((c) => c.origem === 'nova').nome = 'Mata-leão'; }), /mesmo nome de C06/);
  assert.match(mudar((p) => { p.candidatas[0].bloco = 3; }), /não é da expansão/);
  assert.match(mudar((p) => { p.ficam_como_guia.pop(); }), /guia sem destino/);
  assert.match(mudar((p) => { p.candidatas.push({ id: 'ZZ99', nome: 'Técnica a mais', bloco: 26, onda: 4, origem: 'nova' }); }), /a meta é 500/);
  assert.match(mudar((p) => { p.candidatas[1].id = p.candidatas[0].id; }), /repetida na lista/);
});

test('técnica que já entrou na base continua na lista sem contar duas vezes', () => {
  const p = plano(), c = p.candidatas[0];
  assert.deepEqual(conferir(p, { ...f, fichas: [...f.fichas, { id: c.id, nome: c.nome }] }), []);
});
