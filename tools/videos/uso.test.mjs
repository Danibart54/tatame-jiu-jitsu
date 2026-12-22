import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avaliar, escrever, ler, registrar, resumir } from '../uso.mjs';

test('registro de uso preserva o texto, recusa a mesma execução e não mistura estimativa com medida', () => {
  let l = registrar([], { agente: 'a', execucao: 'x1', tokens: '100', itens: '2', obs: 'disse "ok", e fim' }, '2026-12-21');
  l = registrar(l, { agente: 'a', execucao: 'x2', tokens: '900', estimado: true }, '2026-12-21');
  assert.deepEqual(ler(escrever(l)), l);
  assert.throws(() => registrar(l, { agente: 'a', execucao: 'x1' }, '2026-12-21'), /já está registrada/);
  assert.throws(() => registrar(l, { agente: 'a', execucao: 'x3', tokens: 'muitos' }, '2026-12-21'), /inteiro/);
  l = avaliar(l, { execucao: 'x1', aprovados: '2', rejeitados: '0' });
  assert.deepEqual(resumir(l)[0], { agente: 'a', execucoes: 2, medidas: 1, tokens_reais: 100, aprovados: 2, tokens_por_aprovado: 50 });
});

test('o arquivo do projeto abre inteiro e sem execução repetida', () => {
  const texto = readFileSync(new URL('../../reports/uso/execucoes.csv', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const l = ler(texto);
  assert.equal(escrever(l), texto);
  const ids = l.map(x => x.execucao).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(l.every(x => ['', 'real', 'estimado', 'nao_informada'].includes(x.medicao)));
});
