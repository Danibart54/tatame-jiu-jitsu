import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../public/js/nucleo/estado.js';

const video = {youtubeId: 'abcdefghijk', tecnicaId: 'G02'};
const iniciar = (s = null) => E.iniciar({carregar: () => s, salvar() {}});
test('favorito não substitui marcação antiga nem vira resposta do quiz', () => {
  iniciar();
  const antigo = E.marcarTrecho({...video, inicio_seg: 10, nota: 'Pegada'});
  const star = E.marcarTrecho({...video, inicio_seg: 30, favorito: true});
  assert.equal(E.trechoDaPergunta({}, {id:'G02'}, video.youtubeId).id, antigo.id);
  assert.equal(E.marcarTrecho({...video, inicio_seg: 12}).id, antigo.id);
  assert.equal(E.totalTrechos(), 2);
  E.excluirTrecho(video.youtubeId, antigo.id);
  assert.equal(E.trechoPrincipal(video.youtubeId, video.tecnicaId), null);
  assert.equal(E.trechosDoVideo(video.youtubeId)[0].id, star.id);
});

test('etapas, notas e favoritos sobrevivem à edição, cópia e mesclagem por id', () => {
  iniciar();
  const a = E.marcarTrecho({...video, inicio_seg: 0, fim_seg: 4, etapa: 'Entrada', nota: 'Base'});
  const b = E.marcarTrecho({...video, inicio_seg: 6, novo: true, etapa: 'Controle'});
  const antes = structuredClone(E.obter());
  E.marcarTrecho({...video, id: a.id, inicio_seg: 1, fim_seg: 5, favorito: true});
  assert.throws(() => E.marcarTrecho({...video, id: b.id, tecnicaId: 'G03', inicio_seg: 3}));
  assert.throws(() => E.marcarTrecho({...video, inicio_seg: 3, etapa: 'xyz'}));
  E.excluirTrecho(video.youtubeId, b.id);
  iniciar(E.mesclar(antes, E.obter()));
  const {trechos} = JSON.parse(E.exportarTrechos());
  assert.equal(trechos.length, 1);
  assert.equal(trechos[0].nota, undefined, 'a nota é pessoal e a base é pública');
  assert.equal(Object.values(E.obter().trechos)[0][0].nota, 'Base');
  assert.equal(trechos[0].favorito, true);
  assert.equal(trechos[0].etapa, 'Entrada');
});
