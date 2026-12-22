import test from 'node:test';
import assert from 'node:assert/strict';
import { outrosVideos, intervaloRecente, selecionarPratica, priorizarEtapa } from '../../public/js/regras/comparar.js';

const video = { youtube_id: 'AAAAAAAAAAA' };
const outro = { youtube_id: 'BBBBBBBBBBB' };
const geral = { tipo: 'objetivo' };
const especifica = { ...video, tipo: 'video', timestamp_seg: 16 };
const t = { videos: [video, outro], perguntas: [geral, especifica,
  { ...video, timestamp_seg: 18 }, { ...outro, timestamp_seg: 16 },
  { ...video, timestamp_seg: 14 }, { ...especifica, revisao_professor: true },
  { tipo: 'momento_video' }, { timestamp_seg: 15 }, video, { revisao_professor: true }] };

test('comparação exclui repetidos, inválidos e vídeos indisponíveis', () => {
  const videos = [video, { ...video, custom: true }, {}, outro, outro, { youtube_id: 'CCCCCCCCCCC' }];
  assert.deepEqual(outrosVideos(videos, 1, id => id.startsWith('C')), [outro]);
});

test('janela recente de até 30 segundos limitada ao trecho do player', () => {
  const marca = { inicio_seg: 15, fim_seg: 18 };
  assert.deepEqual(intervaloRecente(60.3), { inicio: 31, fim: 61 });
  assert.deepEqual(intervaloRecente(17.5, marca), { inicio: 15, fim: 18 });
  assert.deepEqual(intervaloRecente(18, marca), { inicio: 15, fim: 18 });
  for (const s of [null, 0, NaN, 14, 19]) assert.equal(intervaloRecente(s, marca), null);
});

test('quiz usa só perguntas publicadas do vídeo no intervalo semiaberto', () => {
  assert.deepEqual(selecionarPratica(t, video, { inicio: 15, fim: 18 }),
    { especifica: true, perguntas: [especifica] });
});

test('sem evidência retorna apenas gerais sem vínculo temporal, nem pendências', () => {
  const intervalo = { inicio: 15, fim: 18 };
  for (const [v, janela] of [[video, null], [{ ...video, custom: true }, intervalo],
    [video, { inicio: 0, fim: 10 }], [null, intervalo]]) {
    assert.deepEqual(selecionarPratica(t, v, janela), { especifica: false, perguntas: [geral] });
  }
});

test('a etapa prioriza temas gerais sem modificar as perguntas', () => {
  const erro = { tipo: 'erro' };
  const originais = [geral, erro];
  assert.deepEqual(priorizarEtapa(originais, 'Defesa'), [erro, geral]);
  assert.deepEqual(priorizarEtapa(originais, 'Entrada'), [geral, erro]);
  assert.deepEqual(originais, [geral, erro]);
});
