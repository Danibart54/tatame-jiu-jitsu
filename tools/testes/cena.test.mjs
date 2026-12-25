import test from 'node:test';
import { somarDias } from '../../public/js/nucleo/datas.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { espelhar, esqueleto } from '../../public/js/jogos/boneco.js';
import { enquadrar, naTela } from '../../public/js/jogos/boneco3d.js';
import { arquivoDoBloco, expandir } from '../../public/js/jogos/acervo.js';
import { assentar, encaixe, LONGE, NATURAL } from '../../public/js/jogos/emenda.js';
import * as C from '../../public/js/jogos/cena.js';
import { de, parecidas } from '../../public/js/jogos/domino.js';
import { base, definirPosicoes, serveNoFoco, tecnica } from '../../public/js/nucleo/dados.js';

const ler = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
const { momentoDaReacao, roteiro, somar } = C;
Object.assign(base, ler('public/data/tecnicas.json'));
base.porId = new Map(base.tecnicas.map((t) => [t.id, t]));
definirPosicoes(ler('public/data/posicoes.json'));
const { tecnicas } = base, T = new Map(tecnicas.map((t) => [t.id, t])), blocos = new Map();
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

const cenas = tecnicas.filter(C.podeSerCena), limpo = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const palavras = (s) => new Set(limpo(s).split(/[^a-z0-9]+/).filter((w) => w.length > 3));

test('toda cena tem três opções, uma certa, e a mesma semente dá as mesmas opções', () => {
  assert.ok(cenas.length > 260);
  for (const foco of ['todas', 'gi', 'nogi']) for (const t of cenas) {
    const serve = (x) => serveNoFoco(x, foco);
    if (!serve(t) || !serve(tecnica(t.continuacao))) continue;
    const o = C.opcoes(t.id, 77, { fora: C.rota(t.id, serve), serve });
    assert.equal(new Set(o.map((x) => x.id)).size, C.OPCOES, t.id);
    assert.deepEqual(o.filter((x) => x.tipo === 'certa').map((x) => x.id), [tecnica(t.continuacao).id]);
    assert.ok(o.every((x) => serve(tecnica(x.id))));
    assert.deepEqual(o, C.opcoes(t.id, 77, { fora: C.rota(t.id, serve), serve }));
  }
});

test('só conta como erro o que começa em outra posição e não tem ligação com a cena', () => {
  for (const t of cenas) for (const semente of [3, 4001]) {
    const certa = tecnica(t.continuacao), liga = new Set([...t.conexoes, ...t.ligacoes.map((l) => l.id), ...certa.conexoes]);
    for (const o of C.opcoes(t.id, semente, { fora: C.rota(t.id) })) {
      const x = tecnica(o.id);
      if (o.tipo === 'certa') continue;
      assert.ok(!liga.has(x.id) && ![t.id, certa.id].includes(x.continuacao), `${t.id}: ${x.id}`);
      if (o.tipo === 'longe') assert.ok(![t, certa].some((y) => parecidas(de(x), de(y))), `${t.id}: ${x.id}`);
      else assert.ok(de(x) === de(certa) && o.reacao && limpo(o.reacao) !== limpo(t.reacao_parceiro), `${t.id}: ${x.id}`);
    }
  }
});

test('quem só olha as palavras, o tamanho do nome ou a posição citada não adivinha', () => {
  const programas = {
    palavras: (x, t) => [...palavras(x.nome)].filter((w) => palavras(`${t.nome} ${t.reacao_parceiro}`).has(w)).length,
    posicao: (x, t) => [...palavras(x.nome)].filter((w) => palavras(tecnica(t.continuacao).posicao_partida).has(w)).length,
    maior: (x) => x.nome.length, menor: (x) => -x.nome.length,
  };
  const pontos = {}; let total = 0;
  for (const t of cenas) for (let k = 0; k < 4; k++) {
    const l = C.opcoes(t.id, k * 7919 + 13, { fora: C.rota(t.id) }), certa = l.findIndex((o) => o.tipo === 'certa'); total++;
    for (const [nome, f] of Object.entries(programas)) { const v = l.map((o) => f(tecnica(o.id), t)), m = Math.max(...v); pontos[nome] = (pontos[nome] ?? 0) + (v[certa] === m ? 1 / v.filter((x) => x === m).length : 0); }
  }
  for (const [nome, n] of Object.entries(pontos)) assert.ok(n / total < 0.48, `${nome}: ${(n / total).toFixed(2)}`);
});

test('a rota segue a ficha, não repete técnica, para em 5 decisões e respeita o foco de treino', () => {
  for (const t of cenas) {
    const l = C.rota(t.id);
    assert.ok(l.length >= 2 && l.length <= C.DECISOES + 1 && new Set(l).size === l.length, t.id);
    l.slice(0, -1).forEach((id, i) => assert.equal(tecnica(tecnica(id).continuacao).id, l[i + 1]));
    assert.ok(C.rota(t.id, (x) => serveNoFoco(x, 'nogi')).slice(1).every((id) => serveNoFoco(tecnica(id), 'nogi')));
  }
  assert.ok([...C.EM_REVISAO].every((id) => tecnica(id) && !C.podeSerCena(tecnica(id))));
});

test('o começo: defesa do dia, depois onde travou em outro dia, depois uma obrigatória', () => {
  const vazio = { treinos: [], analises: [], progresso: {}, planos: {}, config: { foco: 'todas' } }, data = '2026-12-25';
  const comPlano = { ...vazio, planos: { [data]: { tecnicaId: 'C01' } } };
  assert.equal(C.inicioDaCena(comPlano, tecnicas, data).id, 'C01');
  const fracos = [{ de: 'S04', data: '2026-12-20' }];
  assert.equal(C.inicioDaCena(comPlano, tecnicas, data, { fracos }).id, 'C01');
  assert.equal(C.inicioDaCena(comPlano, tecnicas, data, { fracos, partidas: [{ inicio: 'C01', data }] }).id, 'S04');
  assert.equal(C.inicioDaCena(comPlano, tecnicas, data, { partidas: [{ inicio: 'C01', data: '2026-12-22' }] }).id, 'C01', 'o plano volta depois de três dias');
  assert.notEqual(C.inicioDaCena(vazio, tecnicas, data, { fracos: [{ de: 'S09', data }] })?.motivo, 'Aqui você travou em outra luta.');
  const noDia = [];
  for (let k = 0; k < 40; k++) { const x = C.inicioDaCena(vazio, tecnicas, data, { partidas: noDia }); assert.ok(x && !noDia.some((p) => p.inicio === x.id)); noDia.push({ inicio: x.id, data }); }
  // Uma luta por dia durante um mês: a mesma abertura não volta em menos de uma semana.
  const mes = [];
  for (let k = 0; k < 30; k++) { const dia = somarDias(data, k), x = C.inicioDaCena(vazio, tecnicas, dia, { partidas: mes }); assert.ok(!mes.slice(-6).some((p) => p.inicio === x.id), dia); mes.push({ inicio: x.id, data: dia }); }
  assert.ok(new Set(mes.map((p) => p.inicio)).size >= 20);
});

test('obrigatória de luta curta aparece no meio de uma luta maior', () => {
  for (const id of ['S01', 'S02', 'S08']) {
    const inicio = C.recuar(id), l = C.rota(inicio);
    assert.ok(l.includes(id) && l.length >= C.rota(id).length, id);
  }
  assert.equal(C.recuar('S04'), 'S04', 'quem já rende uma luta começa por ela');
});

test('o resumo separa de primeira, depois da dica e a escolha que mudou o rumo', () => {
  const elo = (acertou, de, quase) => ({ de, acertou, ...(quase ? { quase } : {}) }), r = C.resumo([elo(true, 'a'), elo(true, 'b', true), elo(false, 'c'), elo(true, 'd')]);
  assert.deepEqual([r.deCara, r.comDica.map((l) => l.de), r.erros.length, r.virada.de], [2, ['b'], 1, 'c']);
});
