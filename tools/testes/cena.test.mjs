import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { espelhar, esqueleto } from '../../public/js/jogos/boneco.js';
import { enquadrar, naTela } from '../../public/js/jogos/boneco3d.js';
import { arquivoDoBloco, expandir } from '../../public/js/jogos/acervo.js';
import { assentar, encaixe, LONGE, NATURAL } from '../../public/js/jogos/emenda.js';
import { momentoDaReacao, roteiro, somar } from '../../public/js/jogos/cena.js';

const ler = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
const { tecnicas } = ler('public/data/tecnicas.json'), T = new Map(tecnicas.map((t) => [t.id, t])), blocos = new Map();
const banco = (b) => { if (!blocos.has(b)) { const x = ler('public/' + arquivoDoBloco(b)); blocos.set(b, { ...x, poses: Object.fromEntries(Object.entries(x.poses).map(([id, p]) => [id, expandir(p)])) }); } return blocos.get(b); };
const dados = (id) => { const b = banco(T.get(id).bloco); return { id, seq: b.sequencias.find((s) => s.tecnica_id === id), poses: b.poses }; };
const juntas = (p) => { const e = esqueleto(p); return [e.azul.quadril, e.azul.ombro, e.laranja.quadril, e.laranja.ombro, ...e.membros.flatMap((m) => m.pontos)]; };
const longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('assentar gira e desliza a dupla inteira sem mudar distância entre juntas', () => {
  const p = Object.values(banco(3).poses).find((x) => !x.sozinho), a = juntas(p), b = juntas(assentar(p, { graus: 73, dx: 40, dz: -25 }));
  for (let i = 0; i < a.length; i += 3) for (let j = i + 1; j < a.length; j += 2) assert.ok(Math.abs(longe(a[i], a[j]) - longe(b[i], b[j])) < 0.01);
  a.forEach((v, i) => assert.ok(Math.abs(v[1] - b[i][1]) < 0.01, 'ninguém sai do tatame'));
});

test('encaixe acha a mesma pose girada, deslizada ou feita pelo outro lado', () => {
  const p = Object.values(banco(3).poses).find((x) => !x.sozinho), virada = assentar(p, { graus: 130, dx: 60, dz: 12 });
  const e = encaixe(p, virada); assert.ok(e.media < 0.01 && e.tipo === 'natural' && !e.espelho);
  const outra = structuredClone(p); espelhar(outra);
  const pano = { ...structuredClone(p), panos: [{ de: 'voce', pontos: [p.voce.quadril, p.parceiro.quadril] }] }, com = assentar(pano, { graus: 41, dx: 9, dz: 3 });
  assert.ok(com.panos[0].pontos.every((v, i) => longe(v, com[i ? 'parceiro' : 'voce'].quadril) < 0.01), 'o kimono vai junto');
  const f = encaixe(p, outra); assert.ok(f.media < 0.01 && f.espelho);
  assert.ok(juntas(assentar(outra, f)).every((v, i) => longe(v, juntas(p)[i]) < 0.02));
  assert.ok(NATURAL < LONGE);
});

test('a câmera acompanha a dupla: a técnica assentada aparece igual na tela', () => {
  const { seq, poses } = dados('S04'), livre = somar([], dados('S04'))[0], filme = somar(somar([], dados('S01')), { id: 'S04', seq, poses }), t = filme[1];
  if (t.tipo === 'corte') return;
  const q0 = enquadrar(livre.quadros.map((q) => q.pose), { giro: livre.camera[0], altura: livre.camera[1] }, 400, 280), q1 = enquadrar(t.quadros.map((q) => q.pose), { giro: t.camera[0], altura: t.camera[1] }, 400, 280);
  assert.ok(Math.abs(q0.escala - q1.escala) < 0.02);
  const a = juntas(livre.quadros[1].pose), b = juntas(t.quadros[1].pose), dx = a.map((p, i) => [naTela(q0, p, 400, 280)[0], naTela(q1, b[i], 400, 280)[0]]);
  const igual = dx.every(([x, y]) => Math.abs(x - y) < 1.5), espelhado = dx.every(([x, y]) => Math.abs(x - (400 - y)) < 1.5);
  assert.ok(igual || espelhado);
});

test('a maioria das técnicas liga com a continuação da ficha sem corte, e a emenda nunca salta', () => {
  let ligadas = 0, total = 0;
  for (const t of tecnicas) {
    if (!t.reacao_parceiro || !T.has(t.continuacao)) continue;
    total++;
    const a = dados(t.id), b = dados(t.continuacao), m = momentoDaReacao(a.seq.quadros.map((q) => a.poses[q.pose]), b.poses[b.seq.quadros[0].pose]);
    assert.ok(m.i >= 0 && m.i < a.seq.quadros.length, t.id);
    if (m.tipo !== 'corte') { ligadas++; assert.ok(m.media <= LONGE, t.id); }
  }
  assert.ok(ligadas / total > 0.75, `${ligadas} de ${total}`);
});

test('o roteiro interrompe cada técnica na reação e mostra a última inteira', () => {
  const ids = ['C01', 'C15', 'C05'], filme = ids.reduce((f, id) => somar(f, dados(id)), []), r = roteiro(filme);
  assert.deepEqual([...new Set(r.map((q) => q.id))], ids);
  assert.equal(r.filter((q) => q.id === 'C05').length, dados('C05').seq.quadros.length);
  assert.ok(filme[0].para >= 1 && r.filter((q) => q.entrada !== 'passo').length === 3);
});
