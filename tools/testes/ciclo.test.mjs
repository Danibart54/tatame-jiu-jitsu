import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cicloAtivo, DIAS, FECHA, fechamentoDoCiclo, montarCiclo, TECNICAS, TEMAS } from '../../public/js/regras/ciclo.js';
import { fasesDaAula, montarAula, QUANTOS, SOLOS } from '../../public/js/regras/em-casa.js';
import { focoDoDia } from '../../public/js/regras/foco.js';
import { proximasMissoes } from '../../public/js/regras/missoes.js';
import { somarDias } from '../../public/js/nucleo/datas.js';
import * as E from '../../public/js/nucleo/estado.js';

const { tecnicas } = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url), 'utf8')), por = new Map(tecnicas.map((t) => [t.id, t])), D = '2026-12-31';
const estado = (o = {}) => ({ config: {}, progresso: {}, analises: [], treinos: [], planos: {}, ...o });
test('cada tema monta seis técnicas dele, com o que falta na frente', () => {
  for (const t of TEMAS) {
    const ids = montarCiclo(estado(), tecnicas, t.id);
    assert.equal(new Set(ids).size, TECNICAS, t.id);
    assert.ok(ids.every((id) => t.blocos.includes(por.get(id).bloco)), t.id);
    const primeira = ids[0], depois = montarCiclo(estado({ progresso: { [primeira]: { dominada: true } } }), tecnicas, t.id);
    assert.ok(!depois.slice(0, 3).includes(primeira), 'dominada vai para o fim');
  }
  assert.deepEqual(montarCiclo(estado(), tecnicas, 'inventado'), []);
});
test('dois dias em cada técnica, e os dois últimos no que não fechou', () => {
  const ids = montarCiclo(estado(), tecnicas, 'passagem'), e = (o) => estado({ config: { ciclo: { tema: 'passagem', desde: D, ids } }, ...o }), dia = (n, o) => cicloAtivo(e(o), tecnicas, somarDias(D, n - 1));
  assert.deepEqual([1, 2, 3, 12].map((n) => dia(n).idDeHoje), [ids[0], ids[0], ids[1], ids[5]]);
  assert.deepEqual([dia(0), dia(DIAS + 1)], [null, null]);
  const feitas = ids.slice(0, 5).map((id) => ({ tecnicaId: id, aprovada: true, data: somarDias(D, 3) })), treinos = [{ data: somarDias(D, 3), tecnicaIds: ids.slice(0, 5) }];
  assert.ok(dia(13, { analises: feitas, treinos }).revendo && dia(13, { analises: feitas, treinos }).idDeHoje === ids[5], 'reta final traz o que faltou');
  for (const ruim of [null, 3, { tema: 'passagem' }, { tema: 'passagem', desde: 'ontem', ids }, { tema: 'passagem', desde: D, ids: 'x' }, { tema: 'passagem', desde: D, ids: ['ZZ'] }, { tema: '__proto__', desde: D, ids }]) assert.equal(cicloAtivo(estado({ config: { ciclo: ruim } }), tecnicas, D), null);
});
test('o ciclo entra no foco e nas missões depois do plano do dia e do golpe sofrido', () => {
  const ids = montarCiclo(estado(), tecnicas, 'raspagem'), config = { ciclo: { tema: 'raspagem', desde: D, ids } }, f = (o) => focoDoDia(estado({ config, ...o }), tecnicas, D);
  assert.deepEqual([f().tipo, f().id], ['ciclo', ids[0]]);
  assert.equal(f({ planos: { [D]: { tecnicaId: 'S04' } } }).tipo, 'plano');
  const ontem = somarDias(D, -1), sofreu = [{ data: ontem, criadoEm: ontem + 'T10:00:00Z', placar: { eu: [], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G03' }] } }], s = f({ treinos: sofreu });
  assert.ok(['defesa', 'orientacao'].includes(s.tipo), s.tipo);
  assert.ok(proximasMissoes(estado({ config }), tecnicas, D).some((m) => m.tecnicaId === ids[0] && /ciclo/.test(m.motivo)));
  assert.ok(!proximasMissoes(estado(), tecnicas, D).some((m) => /ciclo/.test(m.motivo)));
});
test('aparelho atrasado não apaga o ciclo ao sincronizar', () => {
  const novo = E.migrar({ versao: 2, config: { ciclo: { tema: 'raspagem', desde: D, ids: ['R01'] }, cicloEm: '2026-12-31T10:00:00Z' }, atualizadoEm: '2026-12-31T10:00:00Z' }), velho = E.migrar({ versao: 2, config: { metaTreinos: 4 }, atualizadoEm: '2027-01-01T10:00:00Z' });
  assert.equal(E.mesclar(novo, velho).config.ciclo?.tema, 'raspagem');
});
test('aula em casa: 15 minutos, só movimento que se faz sozinho, e o que deu trabalho vem primeiro', () => {
  for (const s of SOLOS) assert.ok(por.get(s.id)?.bloco === 1 && /individual/i.test(por.get(s.id).posicao_partida), s.id);
  const treinos = [{ data: D, dor: 'nao', rolas: { dificuldades: ['Tartaruga'] }, placar: { eu: [], sofri: [{ resultado: 'finalizacao', posicao: 'Tartaruga' }] } }];
  for (let i = 0; i < 12; i++) { const a = montarAula(estado(), somarDias(D, i)); assert.equal(new Set(a.itens.map((x) => x.id)).size, QUANTOS); }
  assert.ok(montarAula(estado({ treinos }), D).itens.slice(0, 3).every((x) => SOLOS.find((s) => s.id === x.id).serve.includes('Tartaruga')));
  assert.ok(!montarAula(estado(), D, { colchonete: false }).itens.some((x) => SOLOS.find((s) => s.id === x.id).chao), 'sem colchonete não tem queda nem rolamento');
  assert.ok(montarAula(estado({ alem: { dias: { [D]: { dor: 2 } } } }), D).dor && !montarAula(estado(), D).dor);
  const a = montarAula(estado(), D), fases = fasesDaAula(a.itens, (id) => por.get(id).nome, (id) => por.get(id).passos[0]), seg = fases.reduce((n, f) => n + f.seg, 0);
  assert.ok(seg >= 14 * 60 && seg <= 16 * 60, `${seg} s`);
  assert.ok(fases.every((f) => f.nome && f.dica && f.item >= -1 && f.item < QUANTOS));
});
test('fechamento: no 14º dia mostra o que passou, o que saiu e um próximo tema com motivo', () => {
  const ids = montarCiclo(estado(), tecnicas, 'passagem'), ciclo = { tema: 'passagem', desde: D, ids }, dia = (n) => somarDias(D, n - 1), e = (o = {}, c = {}) => estado({ config: { ciclo: { ...ciclo, ...c } }, ...o }), f = (n, o, c) => fechamentoDoCiclo(e(o, c), tecnicas, dia(n));
  assert.deepEqual([f(13), f(DIAS + FECHA + 1), f(DIAS, {}, { visto: true })], [null, null, null]);
  assert.ok(f(DIAS) && f(DIAS + FECHA));
  const o = { analises: [{ tecnicaId: ids[0], aprovada: true, data: dia(2) }, { tecnicaId: ids[1], aprovada: true, data: dia(DIAS + 2) }], treinos: [{ data: dia(3), placar: { eu: [{ tecnicaId: ids[0], resultado: 'passagem' }], sofri: [] }, naoFuncionouIds: [ids[2]] }] }, r = f(DIAS + 2, o);
  assert.deepEqual([r.quiz, r.treino, r.saiu, r.faltam.length], [1, 2, 1, 5], 'o que veio depois do ciclo não conta nele');
  const golpe = f(DIAS, { treinos: [{ data: dia(4), placar: { eu: [], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G03' }] } }] }).proximo;
  assert.ok(golpe.tema.id !== 'passagem' && golpe.motivo.includes(por.get('G03').nome));
  for (const t of TEMAS) { const p = fechamentoDoCiclo(estado({ config: { ciclo: { tema: t.id, desde: D, ids: montarCiclo(estado(), tecnicas, t.id) } } }), tecnicas, dia(DIAS)).proximo; assert.ok(p.tema && p.tema.id !== t.id && p.motivo); }
  for (const ruim of [null, { tema: 'passagem', desde: D }, { tema: 'x', desde: D, ids }]) assert.equal(fechamentoDoCiclo(estado({ config: { ciclo: ruim } }), tecnicas, dia(DIAS)), null);
});
test('no ciclo, o que já teve quiz e treino dá a vez para a próxima que falta', () => {
  const ids = montarCiclo(estado(), tecnicas, 'passagem'), e = (analises, treinos) => estado({ config: { ciclo: { tema: 'passagem', desde: D, ids } }, analises, treinos }), d2 = somarDias(D, 1), passou = [{ tecnicaId: ids[0], aprovada: true, data: D }], treinou = [{ data: D, tecnicaIds: [ids[0]] }];
  assert.equal(cicloAtivo(e(passou, []), tecnicas, d2).idDeHoje, ids[0], 'só o quiz: falta tentar no treino');
  assert.equal(cicloAtivo(e(passou, treinou), tecnicas, d2).idDeHoje, ids[1]);
  assert.ok(cicloAtivo(e(ids.map((id) => ({ tecnicaId: id, aprovada: true, data: D })), [{ data: D, tecnicaIds: ids }]), tecnicas, d2).idDeHoje, 'tudo feito não quebra');
});
