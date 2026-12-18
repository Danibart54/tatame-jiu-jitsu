import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularDNA } from '../../public/js/dna.js';

const data = '2026-12-10';
const tecnicas = [{ id: 'A', objetivo_tipo: 'finalizar' }, { id: 'D', objetivo_tipo: 'sair' }];
const calcular = (treinos, progresso) => calcularDNA({ treinos, progresso }, tecnicas, data);

test('DNA distingue 0%, sem dados e falta de evidência prática de golpes sofridos', () => {
  const { eixos, perfil } = calcular([
    { data, placar: { sofri: [{ resultado: 'finalizacao', tecnicaId: 'A' }] } },
    { data, plano: { tecnicaId: 'D', funcionou: 'parcial' } },
    { data: '2026-12-11', naoFuncionouIds: ['D'] },
    { data: '2026-09-11', naoFuncionouIds: ['D'] },
  ], { A: { perguntas: 5, acertos: 0 } });
  assert.equal(eixos[2].teoria, 0);
  assert.equal(eixos[2].pratica, null);
  assert.equal(eixos[3].teoria, null);
  assert.equal(eixos[3].pratica, 50);
  assert.equal(perfil.total, 0);
});

test('DNA evita duplicar placar e eventos de rolas, prioriza tentativas de finalização', () => {
  const eventos = [{ tipo: 'finalizacao', tecnicaId: 'A' }, { tipo: 'tentativa', tecnicaId: 'D' }, { tipo: 'defesa', tecnicaId: 'D' }];
  const { eixos, perfil } = calcular([{ data, placar: { eu: [{ resultado: 'finalizacao', tecnicaId: 'A' }] },
    rolas: { detalhes: [{ eventos }], tentativas: [{ tecnicaId: 'A', total: 5 }] } }]);
  assert.equal(eixos[2].pratica, 20);
  assert.equal(eixos[3].pratica, 50);
  assert.equal(perfil.total, 2);
  assert.equal(perfil.nome, 'Perfil em formação');
});

test('DNA só atribui um perfil após três sessões e mostra versatilidade em empates', () => {
  const treino = tipo => ({ data, rolas: { detalhes: [{ eventos: [{ tipo }] }] } });
  for (const [tipo, nome] of Object.entries({ raspagem:'Guardeiro ofensivo', passagem:'Passador de pressão',
    finalizacao:'Finalizador', defesa:'Contra-atacante', costas:'Especialista em costas', queda:'Quedista' })) {
    assert.equal(calcular(Array(3).fill({ data, placar: { eu: [{ resultado: tipo }] } })).perfil.nome, nome);
  }
  assert.equal(calcular(['raspagem', 'passagem', 'recuperacao'].map(treino)).perfil.nome, 'Lutador versátil');
});
