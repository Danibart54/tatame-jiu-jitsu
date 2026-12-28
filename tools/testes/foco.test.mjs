import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, buscar, textoBusca } from '../../public/js/nucleo/dados.js';
import { focoDoDia, sugestoesComFoco } from '../../public/js/regras/foco.js';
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
