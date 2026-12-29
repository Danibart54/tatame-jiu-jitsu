import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base } from '../../public/js/nucleo/dados.js';
import * as E from '../../public/js/nucleo/estado.js';
import { iniciarSessao, sessaoAtual, percursosDe } from '../../public/js/nucleo/sessao.js';

const ler = caminho => JSON.parse(readFileSync(new URL('../../' + caminho, import.meta.url)));
const tr = ler('public/data/trilhas.json');
const ligacoes = ler('data/ligacoes.json');
const tecnicas = ler('public/data/tecnicas.json').tecnicas;
base.porId = new Map(tecnicas.map(t => [t.id, t]));
base.trilhaPorId = new Map(Object.values(tr).flat().map(t => [t.id,t]));

test('percursos temáticos cobrem cada técnica uma vez e só seguem relações aceitas', () => {
  for (const t of [...tr.principio, ...tr.bloco]) {
    assert.deepEqual(t.percursos.flat().sort(), [...t.ids].sort(), t.id);
    assert.ok(t.ids.length === 1 || t.percursos.some(p => p.length > 1), t.id); // bloco que começou com uma técnica só
    for (const p of t.percursos) {
      assert.ok(p.length >= 1 && p.length <= 6);
      const itens = p.map(id => base.porId.get(id));
      const modos = new Set(itens.map(x => x.modalidade));
      assert.ok(!modos.has('gi') || !modos.has('nogi'));
      for (let i = 1; i < itens.length; i++) {
        const a = itens[i-1], b = itens[i];
        assert.ok(a.conexoes.includes(b.id));
        assert.ok(a.ligacoes.some(l => l.id === b.id && ['continuacao','defesa','variacao','vizinho'].includes(l.tipo)));
        assert.ok(!ligacoes[a.id]?.some(l => l.id === b.id && l.revisao_professor));
        assert.ok(!ligacoes[b.id]?.some(l => l.id === a.id && l.revisao_professor));
        assert.ok([0,1].includes(b.nivel - a.nivel));
      }
    }
  }
});

test('cada índice salvo retoma a técnica correta no percurso, inclusive em estudos individuais', () => {
  E.iniciar({ carregar: () => null, salvar() {} });
  for (const t of base.trilhaPorId.values()) {
    if (t.tipo === 'sequencia') assert.deepEqual(percursosDe(t), [t.ids]);
    for (const [indice, id] of t.ids.entries()) {
      assert.equal(iniciarSessao('trilha', { trilhaId: t.id, indice }), id);
      const { percurso, passo } = sessaoAtual();
      assert.equal(percurso[passo], id);
      assert.deepEqual(E.obter().trilhaAtual, { id: t.id, indice });
    }
  }
});

test('cache legado sem percursos não reintroduz saltos entre técnicas', () => {
  const ids = ['Q01','G01'];
  assert.deepEqual(percursosDe({ ids, tipo: 'bloco' }), [['Q01'],['G01']]);
  assert.deepEqual(percursosDe({ ids, tipo: 'sequencia' }), [ids]);
});
