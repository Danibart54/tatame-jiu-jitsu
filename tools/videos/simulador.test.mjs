import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estilos, niveis, roteiro, decisao, avaliar, nivelSugerido } from '../../public/js/simulador.js';

const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url)));
const porId = new Map(tecnicas.map(t => [t.id, t]));

test('simulador monta todas as trajetórias da base, com recuperação e tempo esgotado', () => {
  for (const {inicios} of Object.values(estilos)) for (const id of inicios) for (const nivel of [1,2,3]) {
    const passos = roteiro(porId, id, nivel);
    assert.equal(passos.length, niveis[nivel].total, id);
    for (const resposta of ['correta', 'errada', 'tempo']) {
      const jogadas = [];
      for (const passo of passos) {
        const atual = decisao(passos, jogadas);
        const q = atual.pergunta;
        assert.ok(!q.youtube_id);
        if (resposta === 'correta') assert.equal(atual.t.id, passo.t.id);
        else assert.equal(atual.recuperacao, jogadas.length % 2 === 1);
        const j = avaliar(atual, resposta === 'tempo' ? null : resposta === 'correta' ? q.correta : (q.correta+1)%4);
        assert.equal(j.acertou, resposta === 'correta');
        assert.ok(j.consequencia && (j.acertou || j.ajuste));
        jogadas.push(j);
      }
      assert.equal(decisao(passos, jogadas), null);
    }
  }
});

test('nível sugerido é por adversário e tem limite de três', () => {
  const h = [{ estilo:'pressao', nivel:1, acertos:2, total:3 }];
  assert.equal(nivelSugerido(h,'pressao'), 1);
  h.push({ estilo:'pressao', nivel:1, acertos:3, total:3 });
  assert.equal(nivelSugerido(h,'pressao'), 2);
  assert.equal(nivelSugerido(h,'defensivo'), 1);
  h.push({ estilo:'pressao', nivel:3, acertos:5, total:5 });
  assert.equal(nivelSugerido(h,'pressao'), 3);
});

test('ficha removida ou substituída por questão de vídeo bloqueia caminho incompleto', () => {
  assert.deepEqual(roteiro(porId, 'INEXISTENTE', 1), []);
  const mapa = new Map(porId);
  const t = mapa.get('S03');
  mapa.set('S03', { ...t, perguntas:t.perguntas.map(q => ({...q, youtube_id:'exemplo'})) });
  assert.deepEqual(roteiro(mapa, 'S03', 1), []);
});
