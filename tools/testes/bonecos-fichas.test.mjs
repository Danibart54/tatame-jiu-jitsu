import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { esqueleto } from '../../public/js/jogos/boneco.js';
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

test('nenhum corpo afunda no tatame em nenhum dos 300 bonecos', () => {
  const ruins = [];
  for (const [b, { poses }] of arquivos) for (const [id, pose] of Object.entries(poses)) {
    const e = esqueleto(pose), corpos = pose.sozinho ? [e.azul] : [e.azul, e.laranja];
    const pontos = corpos.flatMap((c) => [c.quadril, c.ombro]).concat(pose.sozinho ? [] : e.membros.flatMap((m) => m.pontos));
    if (!pontos.flat().every(Number.isFinite) || pontos.some((p) => p[1] < -8)) ruins.push(`${b}/${id}`);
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
