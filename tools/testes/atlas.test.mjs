import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { espelhar, esqueleto, trocar } from '../../public/js/jogos/boneco.js';
import { lugar, renderizar } from '../../public/js/jogos/boneco3d.js';
import { nomeContato, posicaoNoAtlas } from '../../public/js/jogos/atlas.js';
import { ARQUIVO, assinatura, gerarAtlas, posesMontadas } from '../boneco/montar.mjs';
import { atualizar } from '../versionar.mjs';

const ler = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
const atlas = ler('public/data/atlas.json'), banco = ler('public/data/bonecos.json'), { posicoes } = ler('public/data/posicoes.json');
const longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('as poses montadas e o service worker estão em dia com as fontes', () => {
  assert.equal(ler(ARQUIVO).assinatura, assinatura(), 'rode node tools/boneco/montar.mjs e node tools/gerar-dados.mjs');
  const sw = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.equal(atualizar(sw).replace(/\r/g, ''), sw.replace(/\r/g, ''), 'rode node tools/versionar.mjs');
});

test('atlas: toda posição do mapa tem desenho, contatos no corpo e o trabalho de cada um', () => {
  for (const p of posicoes.filter((x) => !x.especial)) {
    const a = posicaoNoAtlas(atlas, p.id);
    assert.ok(a, p.id);
    assert.ok(a.contatos.length >= 3 && a.papeis.voce !== a.papeis.parceiro, p.id);
    for (const c of a.contatos) { assert.ok(lugar(a.pose, c.ponto).em.every(Number.isFinite)); assert.ok(nomeContato(c.ponto).length > 3); }
    const par = p.par && p.par !== p.id && posicaoNoAtlas(atlas, p.par);
    if (par) assert.deepEqual([par.papeis.voce, par.contatos.length], [a.papeis.parceiro, a.contatos.length], p.id + ' e o par contam a mesma história');
  }
});

test('atlas: recusa posição repetida, texto que só vale para um lado e fonte única', () => {
  const receitas = ler('data/boneco/posicoes.json'), poses = posesMontadas(), id = Object.keys(receitas)[0];
  const com = (mudar) => { const r = structuredClone(receitas); mudar(r[id], r); return () => gerarAtlas(poses, posicoes, r); };
  assert.doesNotThrow(com(() => {}));
  assert.throws(com((r) => { r.fontes = r.fontes.slice(0, 1); }), /duas fontes/);
  assert.throws(com((r) => { r.resumo = 'Você segura o quadril dele com as pernas.'; }), /dois lados/);
  assert.throws(com((r) => { r.contatos = r.contatos.slice(0, 2); }), /três a cinco/);
  assert.throws(com((r, t) => { delete t[id]; }), /falta no atlas/);
});

test('trocar de lado ou espelhar duas vezes devolve a mesma pose', () => {
  for (const { pose } of Object.values(atlas.poses)) for (const f of [trocar, espelhar]) {
    const p = structuredClone(pose);
    f(p); f(p);
    for (const q of ['voce', 'parceiro']) for (const parte of ['mao_e', 'mao_d', 'joelho_e', 'joelho_d', 'pe_e', 'pe_d', 'cabeca', 'peito']) assert.ok(longe(lugar(pose, `${q}.${parte}`).em, lugar(p, `${q}.${parte}`).em) < 0.01, `${f.name} ${q}.${parte}`);
  }
});

test('entre dois quadros seguidos nenhuma junta dá salto (queda pode mais) e ninguém atravessa o tatame', () => {
  const juntas = (pose) => { const e = esqueleto(pose); return [e.azul, e.laranja].flatMap((c) => [c.quadril, c.ombro]).concat(e.membros.flatMap((m) => m.pontos)); };
  for (const s of banco.sequencias) for (const quadros of [s.quadros, s.erro.quadros]) for (let i = 0; i < quadros.length; i++) {
    const depois = juntas(banco.poses[quadros[i].pose]);
    assert.ok(depois.every((p) => p[1] > 4), `${s.tecnica_id} ${i} abaixo do tatame`);
    if (i) juntas(banco.poses[quadros[i - 1].pose]).forEach((p, k) => assert.ok(longe(p, depois[k]) < (/^(Q|NE|D)/.test(s.tecnica_id) ? 400 : 300), `${s.tecnica_id} quadro ${i}: junta ${k} andou ${Math.round(longe(p, depois[k]))}`));
  }
});

test('o desenho em 3D pinta os dois corpos em cores diferentes', () => {
  const r = renderizar(Object.values(atlas.poses)[0].pose, { largura: 160, altura: 110 }), cores = { azul: 0, amarelo: 0 };
  const px = r.rgba ?? r;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { if (px[i + 2] > px[i] + 30) cores.azul++; if (px[i] > px[i + 2] + 60) cores.amarelo++; }
  assert.ok(cores.azul > 100 && cores.amarelo > 100, JSON.stringify(cores));
});
