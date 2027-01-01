import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { folhaDoExame, situacaoDe, SITUACOES, textoDaFolha } from '../../public/js/regras/folha.js';

const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url), 'utf8')), roteiro = tecnicas.filter((t) => t.bloco <= 10);
test('a folha do exame traz o roteiro inteiro, com as obrigatórias na frente de cada bloco', () => {
  const f = folhaDoExame(tecnicas, {}), itens = f.flatMap((b) => b.itens);
  assert.deepEqual(f.map((b) => b.bloco), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(new Set(itens.map((t) => t.id)).size, roteiro.length);
  for (const b of f) { const o = b.itens.map((t) => t.obrigatoria); assert.ok(o.lastIndexOf(true) < Math.max(1, o.filter(Boolean).length), 'obrigatória no meio do bloco'); }
  assert.equal(folhaDoExame(tecnicas, {}, 'obrigatorias').flatMap((b) => b.itens).length, 6);
});
test('a situação vem do estudo, e o filtro do que falta tira o que já passou no quiz', () => {
  assert.deepEqual([undefined, { tentativas: 1 }, { tentativas: 1, aprovacoes: 1, revisao: { etapa: 2 } }, { dominada: true, revisao: null }].map(situacaoDe), ['nova', 'vista', 'feita', 'dominada']);
  const p = { [roteiro[0].id]: { dominada: true, tentativas: 4 }, [roteiro[1].id]: { tentativas: 1 }, [roteiro[2].id]: { tentativas: 1, aprovacoes: 1 } }, falta = folhaDoExame(tecnicas, p, 'falta').flatMap((b) => b.itens);
  assert.equal(falta.length, roteiro.length - 2);
  assert.ok(falta.every((t) => SITUACOES[t.situacao]) && !falta.some((t) => t.id === roteiro[0].id));
  const texto = textoDaFolha(folhaDoExame(tecnicas, p), (b) => `Bloco ${b}`);
  assert.equal((texto.match(/\[x\]/g) ?? []).length, 2);
  assert.ok(!/undefined|null/.test(texto));
});
