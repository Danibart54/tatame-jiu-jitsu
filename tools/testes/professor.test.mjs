import test from 'node:test';
import assert from 'node:assert/strict';
import { professorSemanal } from '../../public/js/regras/professor.js';
import { perfilQuiz } from '../../public/js/regras/adaptativo.js';
import * as E from '../../public/js/nucleo/estado.js';

const data = '2026-12-18';
const ataque = { id: 'A', ligacoes: [{ id: 'D', tipo: 'defesa' }] };
const defesa = { id: 'D' };
const tecnicas = [ataque, defesa];
const treino = (dia, ...ids) => ({ data: dia,
  placar: { sofri: ids.map(tecnicaId => ({ resultado: 'finalizacao', tecnicaId })) } });
const analise = acertos => ({ data, tecnicaId: 'D', acertos, total: 5, aprovada: acertos >= 4 });
const perfil = estado => perfilQuiz(defesa, estado, tecnicas, data);
const semana = estado => professorSemanal(estado, tecnicas, data);

test('professor calcula participação com golpes sem identificação, respeita segunda e ignora o futuro', () => {
  const estado = { treinos: [treino('2026-12-13', 'D'), treino('2026-12-14', 'A'),
    treino(data, 'A', null), treino('2026-12-19', 'D')] };
  const copia = structuredClone(estado);
  const p = semana(estado);
  assert.equal(p.treinos, 2);
  assert.equal(p.sofridas, 3);
  assert.equal(p.participacao, 67);
  assert.equal(p.id, 'D');
  assert.equal(p.foco, 'defesa');
  assert.deepEqual(estado, copia);
});

test('professor sem vínculo publicado pede orientação e sem dados pede registro', () => {
  assert.equal(semana({ treinos: [treino(data, 'D')] }).foco, 'orientacao');
  const vazio = semana({ treinos: [treino(data, null)] });
  assert.equal(vazio.participacao, null);
  assert.equal(vazio.foco, 'registro');
});

test('professor agrega tentativas, recomenda fundamentos, prática ou retenção', () => {
  const p = semana({ analises: [analise(1), analise(5)] });
  assert.equal(p.foco, 'fundamentos');
  assert.deepEqual(p.quiz, { acertos: 6, total: 10, id: 'D' });
  assert.equal(semana({ analises: [analise(4)] }).foco, 'aplicacao');
  assert.equal(semana({ progresso: { D: { ultima: '2026-11-18' } } }).foco, 'retencao');
});

test('quiz muda com reprovação, duas aprovações, domínio, intervalo e golpe no treino', () => {
  assert.equal(perfil({}), null);
  assert.equal(perfil({ analises: [analise(2)] }).nome, 'Fundamentos');
  assert.equal(perfil({ analises: [analise(5), analise(4)] }).nome, 'Desafio');
  assert.equal(perfil({ progresso: { D: { dominada: true } } }).nome, 'Transições');
  assert.equal(perfil({ progresso: { D: { dominada: true, ultima: '2026-11-18' } } }).nome, 'Retenção');
  assert.equal(perfil({ treinos: [treino('2026-11-19', 'A')] }).nome, 'Defesa');
  assert.equal(perfil({ treinos: [treino('2026-11-18', 'A')] }), null);
});

test('seleção adaptativa preserva os erros primeiro e não introduz pergunta de vídeo offline', () => {
  E.iniciar({ carregar: () => null });
  E.obter().analises.push({ ...analise(2), erradas: ['0'], perguntas: ['0'] });
  const perguntas = ['detalhe','situacao','continuacao','principio','objetivo','prerequisito','comparacao','video']
    .map((tipo,i) => ({ id: String(i), tipo }));
  const lista = E.montarQuiz({ ...defesa, perguntas }, { data, semVideo: true, prioridade: perfil(E.obter()).prioridade });
  assert.equal(lista.length, 5);
  assert.equal(lista[0].id, '0');
  assert.deepEqual(lista.slice(1,4).map(q => q.id).sort(), ['3','4','5']);
  assert.ok(!lista.some(q => q.tipo === 'video'));
});
