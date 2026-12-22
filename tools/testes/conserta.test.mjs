import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { esqueleto } from '../../public/js/jogos/boneco.js';
import * as C from '../../public/js/jogos/conserta.js';

const ler = (f) => JSON.parse(readFileSync(new URL('../../' + f, import.meta.url)));
const lista = ler('data/boneco/consertos.json'), banco = ler('data/boneco/acervo.json'), { tecnicas } = ler('public/data/tecnicas.json');
const { poses } = banco;
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('cada exercício é válido, começa errado e aceita o lugar certo', () => {
  C.validarConsertos(lista, banco, tecnicas);
  for (const x of lista) {
    const errada = C.poseErrada(x, poses), { ponto } = x.errado;
    assert.notEqual(C.conferir(errada, x, poses, ponto).tipo, 'certo', x.id);
    const alvo = C.naVista(C.lugar(poses[x.pose], ponto), x.vista);
    let p = errada;
    // Arrasta em passos, como o dedo faz.
    const de = C.naVista(C.lugar(errada, ponto), x.vista);
    for (let k = 1; k <= 20; k++) p = C.mover(p, ponto, x.vista, de.map((v, i) => v + (alvo[i] - v) * k / 20));
    assert.equal(C.conferir(p, x, poses, ponto).tipo, 'certo', x.id + ' · ' + C.distancia(p, x, poses));
    for (const outro of x.pontos.filter((y) => y !== ponto)) assert.equal(C.conferir(errada, x, poses, outro).tipo, 'outra');
    assert.equal(C.conferir(errada, x, poses, null).tipo, 'nada');
  }
});

test('arrastar qualquer ponto para qualquer lado mantém os ossos e não quebra a pose', () => {
  for (const x of lista) for (const ponto of x.pontos) for (const [dx, dv] of [[300, 0], [-300, 0], [0, 300], [0, -300], [200, 200]]) {
    let p = C.poseErrada(x, poses);
    const [a, b] = C.naVista(C.lugar(p, ponto), x.vista);
    for (let k = 1; k <= 10; k++) p = C.mover(p, ponto, x.vista, [a + dx * k / 10, b + dv * k / 10]);
    const e = esqueleto(p);
    assert.ok(Math.abs(dist(e.azul.quadril, e.azul.ombro) - 130) < 0.01, x.id);
    for (const m of e.membros) {
      assert.ok(m.pontos.flat().every(Number.isFinite), x.id + ' ' + ponto);
      assert.ok(Math.abs(dist(m.pontos[0], m.pontos[1]) - (m.braco ? 68 : 92)) < 0.01, x.id + ' ' + ponto);
      assert.ok(m.pontos.every((q) => q[1] >= 12), x.id + ' ' + ponto + ' abaixo do tatame');
    }
  }
});

test('mover o quadril deixa ombro, mãos e pés no lugar', () => {
  const x = lista.find((y) => y.id === 's02-quadril'), a = esqueleto(C.poseErrada(x, poses)), b = esqueleto(poses[x.pose]);
  assert.ok(dist(a.azul.ombro, b.azul.ombro) < 0.01);
  for (const m of a.membros.filter((y) => y.azul && !y.braco)) assert.ok(dist(m.pontos[2], b.membros.find((y) => y.id === m.id).pontos[2]) < 25, m.id);
});

test('a rodada começa pelo que falta e aceita uma técnica só', () => {
  const feitos = Object.fromEntries(lista.slice(0, 9).map((x, i) => [x.id, { resultado: i < 4 ? 'direto' : 'viu', em: '2026-12-22T10:0' + i }]));
  const r = C.montarRodada(lista, feitos, 'a');
  assert.equal(r.length, C.RODADA);
  assert.ok(r.slice(0, 3).every((x) => !feitos[x.id]));
  assert.ok(r.slice(3).every((x) => feitos[x.id].resultado === 'viu'));
  assert.ok(C.montarRodada(lista, {}, 'a', 'S02').every((x) => x.tecnica_id === 'S02'));
});

test('exercício ambíguo ou impossível não passa pelo gerador', () => {
  const com = (m) => [{ ...structuredClone(lista[0]), ...m }];
  for (const ruim of [{ tecnica_id: 'X' }, { pose: 's02-0' }, { vista: 'frente' }, { pontos: ['quadril', 'mao_e'] }, { porque: '' }, { errado: { ponto: 'pe_d', em: [70, 14] } }, { errado: { ponto: 'pe_e', em: [0, 0] } }]) {
    assert.throws(() => C.validarConsertos(com(ruim), banco, tecnicas), /Conserto/);
  }
});
