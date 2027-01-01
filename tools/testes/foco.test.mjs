import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, buscar, textoBusca } from '../../public/js/nucleo/dados.js';
import { focoDoDia, prioridadeAtual, sugestoesComFoco } from '../../public/js/regras/foco.js';
import { somarDias } from '../../public/js/nucleo/datas.js';
import { proximasMissoes } from '../../public/js/regras/missoes.js';
import { responderProfessor } from '../../public/js/regras/professor-particular.js';

Object.assign(base, JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url))));
base.porId = new Map(base.tecnicas.map(t => [t.id, t]));
const data = '2026-12-21';
const golpe = (dia, tecnicaId) => ({ data: dia, placar: { sofri: [{ resultado: 'finalizacao', tecnicaId }] } });
const foco = e => focoDoDia(e, base.tecnicas, data);

test('sem registros não há foco inventado e as missões avisam que são gerais', () => {
  assert.equal(foco({}), null);
  const m = proximasMissoes({}, base.tecnicas, data);
  assert.ok(m.every(x => /Poucos dados/.test(x.motivo)));
  assert.deepEqual(m.slice(0, 2).map(x => base.porId.get(x.tecnicaId).objetivo_tipo), ['proteger', 'inverter']);
  assert.ok(m.slice(0, 2).every(x => /guarda/i.test(base.porId.get(x.tecnicaId).posicao_partida)));
});

test('Hoje, missões e professor apontam para a mesma defesa', () => {
  const e = { treinos: [golpe('2026-12-20', 'G05')] };
  const f = foco(e);
  assert.equal(f.tipo, 'defesa');
  assert.equal(proximasMissoes(e, base.tecnicas, data)[0].tecnicaId, f.id);
  assert.equal(sugestoesComFoco(e, base.tecnicas, data).sugestoes[0].id, f.id);
  assert.ok(responderProfessor('O que treinar hoje?', e, undefined, data).texto.includes(base.porId.get(f.id).nome));
});

test('o plano escolhido vence e golpe só com guia leva ao guia', () => {
  const e = { treinos: [golpe('2026-12-20', 'G05')], planos: { [data]: { tecnicaId: 'R01' } } };
  assert.deepEqual([foco(e).tipo, foco(e).id], ['plano', 'R01']);
  // Um golpe que ainda só tem guia: a expansão vai dando técnica de defesa aos outros.
  const so = base.guias.find(x => x.defende?.length === 1 && !base.porId.get(x.defende[0]).ligacoes.some(l => l.tipo === 'defesa'));
  const g = foco({ treinos: [golpe('2026-12-20', so.defende[0])] });
  assert.equal(g.tipo, 'orientacao');
  assert.ok(base.guias.some(x => x.id === g.guiaId));
});

test('perguntas simples de posição e tema recebem ficha do tema certo', () => {
  const casos = { 'como sair da guarda fechada': 'passar', 'como raspar da guarda aberta': 'inverter', 'como finalizar da guarda': 'finalizar',
    'como derrubar': 'derrubar', 'me ensina a fazer queda': 'derrubar' };
  for (const [q, tipo] of Object.entries(casos)) {
    const r = responderProfessor(q, {}, undefined, data);
    assert.ok(r.fontes?.length, q);
    assert.ok(r.fontes.every(t => t.objetivo_tipo === tipo), q);
  }
  assert.ok(responderProfessor('sair de baixo da meia guarda', {}, undefined, data).fontes.every(t => /meia guarda/i.test(t.posicao_partida)));
  assert.deepEqual(responderProfessor('estou tomando muito passagem de guarda', {}, undefined, data).fontes.map(t => t.id), ['P18', 'P19', 'P20']);
  assert.ok(responderProfessor('o que estudar para o exame', {}, undefined, data).fontes.every(t => t.obrigatoria));
});

test('golpe sem nome vira pergunta em vez de defesa errada', () => {
  for (const q of ['como defender estrangulamento', 'fui finalizado hoje']) {
    const r = responderProfessor(q, {}, undefined, data);
    assert.match(r.texto, /Qual golpe/);
    assert.ok(!r.fontes?.length);
    for (const p of r.perguntas) assert.ok(responderProfessor(p, {}, undefined, data).fontes?.length, p);
  }
});

test('apelidos do glossário acham a técnica sem depender do nome em português', () => {
  const casos = { rnc: 'C06', darce: 'FA01', 'inside heel hook': 'PE07', suplex: 'Q14', pummeling: 'NE02', turtle: 'S09' };
  for (const [q, id] of Object.entries(casos)) assert.ok(buscar(q).slice(0, 3).some(t => t.id === id), q);
  assert.equal(textoBusca('Side Control'), '100 kg');
  assert.ok(base.tecnicas.every(t => t.apelidos?.length));
});

// Pedido do dono (31/12/2026): "as técnicas não estão mudando diariamente".
const dia0 = '2026-12-01', em = (n) => somarDias(dia0, n);
const quiz = (id, acertos, d) => ({ tecnicaId: id, acertos, total: 5, aprovada: acertos >= 4, data: d, ts: Date.parse(d) });
test('uma pendência parada não prende a técnica do dia: aparece no dia seguinte e volta espaçada', () => {
  for (const [nome, e] of Object.entries({
    quiz: { analises: [quiz('S04', 2, dia0)] }, dificuldade: { treinos: [{ data: dia0, naoFuncionouIds: ['P01'] }] }, defesa: { treinos: [golpe(dia0, 'G05')] } })) {
    const dias = Array.from({ length: 30 }, (_, i) => (focoDoDia(e, base.tecnicas, em(i)) ? i : null)).filter((x) => x !== null);
    assert.deepEqual(dias, [1, 4, 8, 13, 19, 26], nome);
    assert.ok(prioridadeAtual(e, base.tecnicas, em(2)), nome + ': o resumo da semana continua sabendo o que falta');
  }
  const revisao = { progresso: { S04: { aprovacoes: 1, revisao: { proxima: dia0, etapa: 1 } } } };
  assert.ok(Array.from({ length: 40 }, (_, i) => focoDoDia(revisao, base.tecnicas, em(i))).every((f) => !f), 'revisão é do botão de revisões, não do destaque');
  assert.equal(prioridadeAtual(revisao, base.tecnicas, em(1))?.id, 'S04', 'mas continua sendo cobrada');
});
test('muitas pendências do mesmo dia se revezam em vez de sumir', () => {
  const ids = ['S04', 'P01', 'R01', 'G01'], e = { analises: ids.map((id) => quiz(id, 2, dia0)) };
  const vistas = Array.from({ length: 12 }, (_, i) => focoDoDia(e, base.tecnicas, em(i))?.id).filter(Boolean);
  assert.deepEqual([...new Set(vistas)].sort(), [...ids].sort());
});
test('em históricos sorteados, a técnica não se repete de um dia para o outro sem a pessoa escolher', () => {
  let s = 7; const n = (k) => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) % k, ids = base.tecnicas.map((t) => t.id), sorte = () => ids[n(ids.length)];
  for (let caso = 0; caso < 12; caso++) {
    const e = { treinos: [], analises: [], progresso: {}, planos: {} };
    let antes, repetiu = 0, focos = 0;
    for (let i = 0; i < 45; i++) {
      const d = em(i), f = focoDoDia(e, base.tecnicas, d);
      if (f) { focos++; if (f.id === antes) repetiu++; }
      antes = f?.id;
      if (n(3) === 0) e.treinos.push({ ...golpe(d, sorte()), naoFuncionouIds: [sorte()] });
      if (n(2) === 0) { const id = n(2) && f ? f.id : sorte(), ac = n(6); e.analises.push(quiz(id, ac, d)); if (ac >= 4) e.progresso[id] = { aprovacoes: 1, tentativas: 1, ultima: d, revisao: { proxima: somarDias(d, 1), etapa: 1 } }; }
    }
    assert.ok(focos > 15, `caso ${caso}: só ${focos} focos`);
    assert.equal(repetiu, 0, `caso ${caso}: ${repetiu} repetições em ${focos} focos`);
  }
});
test('escolha da pessoa vale todo dia, mesmo repetida', () => {
  const planos = Object.fromEntries([0, 1, 2].map((i) => [em(i), { tecnicaId: 'R01' }]));
  assert.deepEqual([0, 1, 2].map((i) => focoDoDia({ planos }, base.tecnicas, em(i)).id), ['R01', 'R01', 'R01']);
});

// Pedido do dono (01/01/2027): "a posição não aparecer novamente caso seja feita".
test('passou no quiz, sai do destaque; só um quiz errado depois disso traz de volta', () => {
  const sofreu = (n) => golpe(em(n), 'G05'), base0 = { treinos: [sofreu(0)], analises: [] }, id = focoDoDia(base0, base.tecnicas, em(1)).id, dias = (e, de, ate) => Array.from({ length: ate - de }, (_, i) => focoDoDia(e, base.tecnicas, em(de + i))?.id);
  const passou = { ...base0, analises: [quiz(id, 5, em(1))] };
  assert.equal(focoDoDia(passou, base.tecnicas, em(1))?.id, id, 'no próprio dia continua na tela');
  assert.ok(!dias(passou, 2, 40).includes(id));
  assert.ok(!dias({ ...passou, treinos: [sofreu(0), sofreu(5)] }, 2, 40).includes(id), 'levou de novo: quem cobra são as missões');
  assert.equal(proximasMissoes({ ...passou, treinos: [sofreu(0), sofreu(5)] }, base.tecnicas, em(6))[0].tecnicaId, id);
  assert.ok(dias({ ...passou, analises: [...passou.analises, quiz(id, 1, em(6))] }, 7, 20).includes(id), 'errou depois: volta');
  assert.ok(!dias({ progresso: { [id]: { aprovacoes: 2 } }, treinos: [sofreu(0)] }, 1, 40).includes(id), 'vale também para o que já saiu da lista recente');
});
