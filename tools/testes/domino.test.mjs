import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, definirPosicoes, posicaoDoTexto, serveNoFoco, tecnica } from '../../public/js/nucleo/dados.js';
import * as D from '../../public/js/jogos/domino.js';
import * as E from '../../public/js/nucleo/estado.js';

const ler = (f) => JSON.parse(readFileSync(new URL('../../public/data/' + f, import.meta.url)));
Object.assign(base, ler('tecnicas.json'));
base.porId = new Map(base.tecnicas.map((t) => [t.id, t]));
definirPosicoes(ler('posicoes.json'));
const de = (t) => posicaoDoTexto(t.posicao_partida).id, para = (t) => posicaoDoTexto(t.posicao_chegada).id;

test('toda jogada tem saída, quatro opções diferentes e nenhuma errada que começa ali', () => {
  for (const foco of ['todas', 'gi', 'nogi']) for (let i = 0; i < 20; i++) {
    const serve = (t) => serveNoFoco(t, foco);
    let j = D.novoJogo(i * 104729, serve), defesas = 0;
    for (let k = 0; k < 40 && !j.fim; k++) {
      assert.equal(new Set(j.opcoes).size, D.OPCOES);
      const certas = j.opcoes.filter((id) => D.certa(j, id));
      assert.equal(certas.length, 1);
      if (j.fase === 'defesa') assert.ok(!D.finaliza(tecnica(certas[0])));
      for (const id of j.opcoes) assert.ok(serve(tecnica(id)));
      if (j.fase === 'defesa') { defesas++; for (const id of j.opcoes) if (!certas.includes(id)) assert.notEqual(de(tecnica(id)), j.pos); }
      const id = certas[0], antes = j;
      j = D.jogar(j, id, serve);
      assert.equal(j.corrente.length, antes.corrente.length + 1);
      if (j.fase === 'escolher' && !j.fim && !j.voltou) assert.equal(j.pos, para(tecnica(id)));
      if (j.fase === 'defesa') assert.equal(j.pos, antes.pos);
    }
    assert.ok(j.corrente.length >= 30, `corrente curta: ${j.corrente.length} (${foco}, ${i})`);
    assert.equal(new Set(j.corrente.map((x) => x.id)).size, j.corrente.length);
  }
});

test('três erros encerram; a peça errada não entra na corrente', () => {
  let j = D.novoJogo(7);
  for (let i = 0; i < D.VIDAS; i++) j = D.jogar(j, j.opcoes.find((id) => !D.certa(j, id)));
  assert.deepEqual([j.fim, j.vidas, j.corrente.length, j.erros.length, D.pontos(j)], ['vidas', 0, 0, 3, 0]);
  assert.equal(D.jogar(j, 'S01'), j);
});

test('finalização dá bônus e abre outra luta na mesma corrente', () => {
  let vistas = 0, defesas = 0, lances = 0;
  for (let i = 0; i < 40; i++) {
    let j = D.novoJogo(i * 31);
    for (let k = 0; k < 15; k++) {
      const id = j.opcoes.find((x) => D.certa(j, x)), antes = j;
      j = D.jogar(j, id);
      lances++;
      defesas += j.fase === 'defesa';
      if (!D.finaliza(tecnica(id))) continue;
      vistas++;
      assert.deepEqual([j.fim, j.voltou, D.pontos(j) - D.pontos(antes)], [null, true, 1 + D.BONUS]);
    }
  }
  assert.ok(vistas > 60, 'poucas finalizações: ' + vistas);
  assert.ok(defesas / lances > 0.08, 'poucas defesas: ' + defesas + '/' + lances);
});

test('recorde: só sobe, sincroniza pelo maior e ignora lixo', () => {
  E.iniciar({ carregar: () => null, salvar: () => true });
  assert.equal(E.registrarDomino({ pontos: 0, pecas: 0 }), false);
  assert.equal(E.registrarDomino({ pontos: 8, pecas: 5 }), true);
  assert.equal(E.registrarDomino({ pontos: 8, pecas: 8 }), false);
  assert.equal(E.obter().jogos.domino.pecas, 5);
  const r = (pontos, em) => ({ pontos, pecas: pontos, em });
  const a = { atualizadoEm: '2026-12-24T10:00:00Z', jogos: { domino: r(9, '2026-12-23') } }, b = { atualizadoEm: '2026-12-24T11:00:00Z', jogos: { domino: r(4, '2026-12-24') } };
  assert.equal(E.mesclar(a, b).jogos.domino.pontos, 9);
  assert.equal(E.mesclar(b, a).jogos.domino.pontos, 9);
  assert.equal(E.mesclar(a, { ...b, jogos: { domino: 'x' } }).jogos.domino.pontos, 9);
});
