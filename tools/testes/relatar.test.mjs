import test from 'node:test';
import assert from 'node:assert/strict';
import { criarRelato } from '../../public/js/nucleo/relatar.js';

const pergunta = { id: 'G01-Q1', enunciado: 'Teste', correta: 1 };
const video = { youtube_id: 'abcdefghijk' };
const t = { id: 'G01', perguntas: [pergunta, {}], videos: [video] };

test('relato de pergunta usa somente os códigos públicos e o motivo escolhido', () => {
  const motivo = 'Alternativas pouco plausíveis';
  const relato = criarRelato(t, { pergunta: { chave: pergunta.id, resposta: 3 } }, motivo);
  assert.deepEqual(relato, { app: 'tatame', tipo: 'problema', versao: 1, base: '', tecnica_id: 'G01', pergunta_id: 'G01-Q1', motivo });
  assert.equal(criarRelato(t, { pergunta: t.perguntas[1] }, motivo).pergunta_id, 'G01#1');
  assert.equal(criarRelato(t, { pergunta }, 'texto arbitrário'), null);
  assert.equal(criarRelato(t, { pergunta: { chave: 'S01#1' } }, motivo), null);
});

test('relato do vídeo exclui marcações, vídeos pessoais e vídeos de outras fichas', () => {
  const relatar = v => criarRelato(t, { video: v }, 'Trecho incorreto');
  assert.equal(relatar({ ...video, custom: true }), null);
  assert.equal(relatar({ youtube_id: 'abcdefghij2' }), null);
  assert.equal(relatar({ ...video, nota: 'privada' }).youtube_id, video.youtube_id);
  assert.ok(!('nota' in relatar({ ...video, nota: 'privada' })));
});
