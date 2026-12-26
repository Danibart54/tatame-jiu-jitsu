import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerCatalogo } from '../catalogo.mjs';
import { partidas, estilos, niveis, roteiro, decisao, avaliar, nivelSugerido } from '../../public/js/jogos/simulador.js';

const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url)));
const porId = new Map(tecnicas.map(t => [t.id, t]));
const aprovado = new Map(lerCatalogo().map(t => [t.id, t.quiz?.perguntas ?? []]));
// Pergunta tirada pela prova cega interrompe a trajetória até ser trocada: a tela avisa e oferece outra.
const suspensa = (id, passos) => {
  for (let t = porId.get(id); passos-- && t; t = porId.get(t.continuacao))
    if (['continuacao', 'situacao'].some(k => !t.perguntas.some(q => q.tipo === k) && aprovado.get(t.id).some(q => q.tipo === k))) return true;
  return false;
};

test('simulador monta todas as trajetórias da base, com recuperação e tempo esgotado', () => {
  for (const {inicios} of Object.values(estilos)) for (const id of inicios) for (const nivel of [1,2,3]) {
    const passos = roteiro(porId, id, nivel);
    if (!passos.length && suspensa(id, niveis[nivel].total)) continue;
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

test('adaptação prioriza erros reais e evita repetir a partida anterior', () => {
  const data='2026-12-22';
  const estado={simulacoes:[{data,estilo:'guardeiro',tecnicaId:'P01',errosIds:['P11']}]};
  const escolher = () => partidas(porId,estado,'guardeiro',1,data)[0];
  assert.equal(escolher().t.id,'P11');
  estado.simulacoes.push({data,estilo:'guardeiro',tecnicaId:'P11',errosIds:[]});
  assert.notEqual(escolher().t.id,'P11');
  estado.simulacoes=[];
  estado.treinos=[{data,naoFuncionouIds:['P11']}];
  assert.equal(escolher().t.id,'P11');
  estado.treinos=[];
  estado.analises=[{data,tecnicaId:'P11',total:5,acertos:1}];
  assert.equal(escolher().t.id,'P11');
  estado.analises[0].data='2026-11-22';
  assert.notEqual(escolher().t.id,'P11');
});
test('cada combinação de rival, ritmo e foco oferece cadeias verificadas, sem repetição',()=>{
  for(const foco of ['todas','gi','nogi']) for(const estilo in estilos) for(const nivel of [1,2,3]){
    const opcoes=partidas(porId,{config:{foco}},estilo,nivel,'2026-12-22');
    assert.ok(opcoes.length>3);
    for(const {t,fichas} of opcoes){
      if (!suspensa(t.id,niveis[nivel].total)) assert.equal(roteiro(porId,t.id,nivel).length,niveis[nivel].total,t.id);
      assert.equal(new Set(fichas).size,fichas.length);
      for(const x of fichas){
        assert.ok(x.sugestoesJogo.includes(x.continuacao));
        assert.ok(foco==='todas'||x.modalidade==='ambos'||x.modalidade===foco);
      }
    }
  }
});
