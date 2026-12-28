import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { esqueleto, interpolar } from '../../public/js/jogos/boneco.js';
import { arquivoDoBloco, compactar, expandir } from '../../public/js/jogos/acervo.js';

const ler = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
const { tecnicas } = ler('public/data/tecnicas.json'), jogos = ler('public/data/bonecos.json');
const blocos = [...new Set(tecnicas.map((t) => t.bloco))].sort((a, b) => a - b);
const arquivos = new Map(blocos.map((b) => { const x = ler('public/' + arquivoDoBloco(b)); return [b, { ...x, poses: Object.fromEntries(Object.entries(x.poses).map(([id, p]) => [id, expandir(p)])) }]; }));
const daTecnica = (t) => arquivos.get(t.bloco).sequencias.find((s) => s.tecnica_id === t.id);

test('toda técnica tem boneco no arquivo do seu bloco, com um quadro por passo e o erro', () => {
  const sem = tecnicas.filter((t) => !daTecnica(t)).map((t) => t.id);
  assert.deepEqual(sem, []);
  for (const t of tecnicas) {
    const s = daTecnica(t), { poses } = arquivos.get(t.bloco);
    assert.deepEqual([...new Set(s.quadros.map((q) => q.passo))].sort((a, b) => a - b), t.passos.map((_, i) => i), `${t.id}: passo sem quadro`);
    assert.ok(s.erro.quadros.length >= 2 && /\.$/.test(s.erro.fim), `${t.id}: erro incompleto`);
    for (const q of [...s.quadros, ...s.erro.quadros]) assert.ok(poses[q.pose], `${t.id}: ${q.pose}`);
  }
});

test('nenhum corpo afunda no tatame em nenhum dos bonecos', () => {
  const ruins = [];
  for (const [b, { poses }] of arquivos) for (const [id, pose] of Object.entries(poses)) {
    const e = esqueleto(pose), corpos = pose.sozinho ? [e.azul] : [e.azul, e.laranja];
    const pontos = corpos.flatMap((c) => [c.quadril, c.ombro]).concat(pose.sozinho ? [] : e.membros.flatMap((m) => m.pontos));
    if (!pontos.flat().every(Number.isFinite) || pontos.some((p) => p[1] < -8)) ruins.push(`${b}/${id}`);
  }
  assert.deepEqual(ruins, []);
});

test('entre dois quadros seguidos nenhuma junta dá salto (queda pode mais), em todos os bonecos, com ou sem fontes', () => {
  const longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), ruins = [];
  // As primeiras são o tronco (quadril e ombro) de cada corpo; depois vêm braços e pernas. No exercício individual só há um corpo.
  const juntas = (pose) => { const e = esqueleto(pose), corpos = pose.sozinho ? [e.azul] : [e.azul, e.laranja]; return corpos.flatMap((c) => [c.quadril, c.ombro]).concat(e.membros.filter((m) => m.azul || !pose.sozinho).flatMap((m) => m.pontos)); };
  for (const t of tecnicas) {
    const s = daTecnica(t), { poses } = arquivos.get(t.bloco), teto = /^(W?Q|NE|D)/.test(t.id) ? 400 : 300;
    for (const quadros of [s.quadros, s.erro.quadros]) for (const [i, q] of quadros.entries()) {
      const b = poses[q.pose], a = i && poses[quadros[i - 1].pose], fim = juntas(b);
      if (!fim.every((p) => p[1] > 4)) ruins.push(`${q.pose}: abaixo do tatame`);
      if (!a) continue;
      // O tronco anda até 300 (400 em queda). A ponta da perna vai mais longe quando o corpo gira, como na raspagem que termina por cima.
      const tronco = b.sozinho ? 2 : 4;
      let antes = juntas(a);
      const andou = Math.max(...antes.map((p, k) => longe(p, fim[k]) / (k < tronco ? 1 : 1.4)));
      if (andou >= teto) ruins.push(`${q.pose}: anda ${Math.round(andou)}`);
      // O que se vê na tela: em 1/25 da passagem, nenhuma junta pode pular.
      let pulo = 0;
      for (let k = 1; k <= 25; k++) { const agora = juntas(interpolar(a, b, k / 25)); agora.forEach((p, j) => { pulo = Math.max(pulo, longe(p, antes[j])); }); antes = agora; }
      if (pulo >= 42) ruins.push(`${q.pose}: pula ${Math.round(pulo)} no meio do movimento`);
    }
  }
  assert.deepEqual(ruins, []);
});

test('boneco da ficha avisa a origem e fica fora dos jogos', () => {
  const nosJogos = new Set(jogos.sequencias.map((s) => s.tecnica_id));
  for (const t of tecnicas) { const s = daTecnica(t); if (s.origem === 'ficha') assert.ok(!nosJogos.has(t.id), t.id); }
  assert.ok(jogos.sequencias.every((s) => s.origem !== 'ficha') && jogos.sequencias.length >= 6);
  for (const id of ['S01', 'S02', 'S04', 'S08', 'S09', 'D05']) assert.ok(nosJogos.has(id), id);
  // Exercício individual pode ter fontes, mas os jogos perguntam sobre os dois corpos.
  const sos = new Set(tecnicas.filter((t) => daTecnica(t).quadros.some((q) => arquivos.get(t.bloco).poses[q.pose].sozinho)).map((t) => t.id));
  assert.ok(sos.size && [...sos].every((id) => !nosJogos.has(id)));
});

test('a forma curta devolve a mesma pose, com e sem parceiro', () => {
  const alguma = Object.values(arquivos.get(1).poses);
  const so = alguma.find((p) => p.sozinho), dupla = alguma.find((p) => !p.sozinho) ?? Object.values(arquivos.get(3).poses)[0];
  assert.ok(so && dupla);
  for (const p of [so, dupla]) assert.deepEqual(compactar(expandir(compactar(p))), compactar(p));
  assert.equal(compactar(so).a, undefined);
});

test('cada bloco de bonecos continua leve para o celular', () => {
  for (const b of blocos) assert.ok(statSync(new URL('../../public/' + arquivoDoBloco(b), import.meta.url)).size < 400_000, `bloco ${b}`);
});
