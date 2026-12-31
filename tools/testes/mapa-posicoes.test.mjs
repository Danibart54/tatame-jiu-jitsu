import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, definirPosicoes } from '../../public/js/nucleo/dados.js';
import { TEMAS } from '../../public/js/regras/ciclo.js';
import { estudarDaqui, lugarDe, LUGARES, mapaDoRola } from '../../public/js/regras/mapa-posicoes.js';

const ler = (p) => JSON.parse(readFileSync(new URL('../../public/data/' + p, import.meta.url), 'utf8'));
Object.assign(base, ler('tecnicas.json')); base.porId = new Map(base.tecnicas.map((t) => [t.id, t])); definirPosicoes(ler('posicoes.json'));
const D = '2026-12-31', treino = (eu, sofri, x = {}) => ({ data: D, placar: { eu, sofri }, ...x }), v = (n, x) => Array.from({ length: n }, () => x), por = (m, id) => m.lugares.find((x) => x.id === id);

test('toda posição do catálogo tem lugar no mapa, e todo lugar leva a um ciclo que existe', () => {
  for (const p of base.posicoes) if (!p.especial) assert.ok(LUGARES.some((l) => l.id === lugarDe(p)), p.id);
  for (const l of LUGARES) for (const t of l.temas) assert.ok(TEMAS.some((x) => x.id === t), t);
});
test('cada lance cai onde você estava, dos dois lados', () => {
  const m = mapaDoRola({ treinos: [treino([{ resultado: 'raspagem' }, { resultado: 'passagem' }, { resultado: 'queda' }, { resultado: 'finalizacao', tecnicaId: 'L02' }], [{ resultado: 'passagem' }, { resultado: 'raspagem' }, { resultado: 'montada' }, { resultado: 'finalizacao', tecnicaId: 'G04' }])] }, D);
  assert.deepEqual([por(m, 'guarda').deu, por(m, 'guarda').levou, por(m, 'passando').deu, por(m, 'em-pe').deu, por(m, 'lado').deu, por(m, 'montada').levou], [1, 1, 1, 1, 1, 1]);
  assert.equal(por(m, 'passando').levou, 2, 'raspagem sofrida e kimura da guarda dele: você estava na guarda dele');
  assert.deepEqual(por(m, 'lado').seus, [['L02', 1]]);
});
test('forte e trava precisam de base, e o período corta o que é velho', () => {
  const e = { treinos: [treino(v(4, { resultado: 'raspagem' }), v(3, { resultado: 'costas' }), { rolas: { dificuldades: ['Costas'] } }), { ...treino(v(9, { resultado: 'queda' }), []), data: '2026-01-01' }] }, m = mapaDoRola(e, D);
  assert.deepEqual([m.forte.id, m.trava.id, m.trava.contra, m.trava.tema, m.pouco], ['guarda', 'costas', 4, 'saidas', false]);
  assert.equal(por(m, 'em-pe').deu, 0); assert.equal(por(mapaDoRola(e, D, 0), 'em-pe').deu, 9);
  const vazio = mapaDoRola({}, D); assert.ok(vazio.pouco && !vazio.forte && !vazio.trava && vazio.lugares.every((x) => x.situacao === 'vazio'));
  assert.ok(mapaDoRola({ treinos: [treino([{ resultado: 'raspagem' }], [])] }, D).pouco);
  assert.doesNotThrow(() => mapaDoRola({ treinos: [{ data: D }, treino([{ resultado: 'x' }, { resultado: 'finalizacao', tecnicaId: 'ZZ' }], [])] }, D));
});
test('para estudar dali: saída primeiro quando trava, e nada que já passou', () => {
  for (const l of LUGARES) assert.ok(estudarDaqui({ progresso: {} }, base.posicoes, l.id, 'disputa').length === 3, l.id);
  const trava = estudarDaqui({ progresso: {} }, base.posicoes, 'montada', 'trava');
  assert.ok(trava.every((t) => ['sair', 'proteger'].includes(t.objetivo_tipo)), trava.map((t) => t.id).join());
  assert.ok(!estudarDaqui({ progresso: { [trava[0].id]: { aprovacoes: 1 } } }, base.posicoes, 'montada', 'trava').some((t) => t.id === trava[0].id));
});

import { evolucaoLugar } from '../../public/js/regras/mapa-posicoes.js';
test('evolução compara janelas distintas por sessão e separa defesa de ataque sofrido',()=>{
  const lance={resultado:'queda'}, defesa={tipo:'defesa',tecnicaId:'G02'};
  const estado={treinos:[treino([lance,lance],[],{rolas:{detalhes:[{eventos:[defesa,defesa]}]}}),
    treino([],[lance],{data:'2026-12-02'}),treino([lance],[],{data:'2026-12-01'}),
    treino([],[lance],{data:'2027-01-01'})]};
  const {atual,anterior,comparavel}=evolucaoLugar(estado,D,30,'em-pe');
  assert.deepEqual([atual.treinos,atual.ataques,atual.sofridos,anterior.treinos,anterior.ataques,comparavel],[2,1,1,1,1,false]);
  assert.equal(evolucaoLugar(estado,D,30,'passando').atual.defesas,1);
  assert.equal(evolucaoLugar(estado,D,0,'em-pe'),null);
});
