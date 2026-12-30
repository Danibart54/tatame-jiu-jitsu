import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base } from '../../public/js/nucleo/dados.js';
import { SO_DEPOIS, TERMOS, termosDaPergunta, vistaDaPergunta } from '../../public/js/regras/termos.js';

const ler = (p) => JSON.parse(readFileSync(new URL('../../public/data/' + p, import.meta.url), 'utf8')), t = ler('tecnicas.json');
Object.assign(base, t, { posicoes: ler('posicoes.json').posicoes, porId: new Map(t.tecnicas.map((x) => [x.id, x])) });
const perguntas = t.tecnicas.flatMap((x) => x.perguntas.map((p) => ({ p, t: x })));

test('toda pergunta que fala em figura 4 explica a pegada e mostra o desenho', () => {
  const com = perguntas.filter(({ p }) => /figura (4|quatro)/i.test(p.enunciado));
  assert.ok(com.length > 20);
  for (const { p, t: x } of com) assert.ok(termosDaPergunta(p, { t: x, respondida: true }).some((y) => y.id === 'figura-4' && y.foto), p.id);
  // Quem ainda não respondeu só fica sem a explicação quando a pergunta é justamente essa.
  assert.deepEqual(com.filter(({ p, t: x }) => !termosDaPergunta(p, { t: x }).some((y) => y.id === 'figura-4')).map(({ p }) => p.id), Object.keys(SO_DEPOIS));
});
test('nenhuma pergunta manda ver um vídeo que não está na tela', () => {
  const pedem = perguntas.filter(({ p }) => /observe o v[ií]deo|veja o v[ií]deo/i.test(p.enunciado));
  assert.ok(pedem.length);
  for (const { p } of pedem) { const v = vistaDaPergunta(p); assert.ok(v.trecho?.youtube_id && Number.isFinite(v.trecho.inicio_seg), p.id); assert.ok(!/observe o v/i.test(v.texto) && v.texto.length > 15, p.id); }
  assert.equal(vistaDaPergunta({ enunciado: 'Ele senta. E agora?' }).trecho, null);
  for (const { p } of perguntas) assert.ok(!/\b(na|a|da) (imagem|foto|ilustração)\b|\bno desenho\b/i.test(p.enunciado), p.id);
});
test('termos: três no máximo, com texto, foto de boneco conferido e sem repetir a cena', () => {
  for (const x of TERMOS) {
    if (x.ficha) assert.ok(base.porId.has(x.ficha), x.id);
    if (x.pos) assert.ok(base.posicoes.some((y) => y.id === x.pos), x.id);
    if (x.foto) {
      const f = base.porId.get(x.foto.tecnica), banco = ler(`bonecos-${String(f.bloco).padStart(2, '0')}.json`), s = banco.sequencias.find((y) => y.tecnica_id === f.id);
      assert.ok(s.origem !== 'ficha' && banco.poses[s.quadros[x.foto.quadro].pose], x.id);
    }
  }
  for (const { p, t: x } of perguntas) { const l = termosDaPergunta(p, { t: x }); assert.ok(l.length <= 3); for (const y of l) assert.ok(y.texto.length > 2, `${p.id} ${y.id}`); }
  const p = { enunciado: 'Na De La Riva, ele recua.', alternativas: ['a', 'b', 'c', 'd'] };
  assert.equal(termosDaPergunta(p, { pos: 'de-la-riva-por-cima' }).length, 0);
  assert.equal(termosDaPergunta({ enunciado: 'Na reverse De La Riva', alternativas: [] })[0].id, 'reverse-de-la-riva-por-baixo');
  assert.equal(termosDaPergunta({ enunciado: 'Segurar com a gola', alternativas: ['Fazer o underhook'] })[0].id, 'underhook');
});
