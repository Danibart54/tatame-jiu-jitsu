import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, tecnica } from '../../public/js/nucleo/dados.js';
import { responderProfessor } from '../../public/js/regras/professor-particular.js';

Object.assign(base, JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url))));
base.porId = new Map(base.tecnicas.map(t => [t.id, t]));
const data = '2026-04-30';
const responder = (pergunta, estado = {}, contexto) => responderProfessor(pergunta, estado, contexto, data);

test('professor usa o placar e o último quiz no período, sem alterar o diário', () => {
  const treino = (data, tecnicaId) => ({ data, placar: { sofri: [{ resultado: 'queda', tecnicaId }] } });
  const estado = {
    treinos: [treino('2026-03-31','Q06'), treino('2026-05-01','Q06'), treino('2026-04-01','Q07')],
    analises: [1, 3].map(acertos => ({ data, tecnicaId: 'NE08', acertos, total: 4, ts: acertos })),
  };
  const antes = structuredClone(estado);
  const r = responder('O que treinar hoje?', estado);
  assert.equal(r.contexto.id, 'NE08');
  assert.match(r.amostra, /1 vez em 1 treino/);
  assert.match(r.amostra, /3 de 4/);
  assert.deepEqual(estado, antes);
  assert.ok(responder('O que treinar hoje?').registro);
});

test('professor não duplica finalizações do placar e do rola', () => {
  const evento = { tipo: 'finalizacao_sofrida', tecnicaId: 'L01' };
  const rolas = { detalhes: [{ eventos: [evento] }] };
  const placar = { sofri: [{ resultado: 'finalizacao', tecnicaId: 'L01' }] };
  const r = responder('Sempre tomo americana nos 100 kg', { treinos: [{data, rolas, placar}, {data, rolas}] });
  assert.equal(r.contexto.id, 'S23');
  assert.match(r.amostra, /2 vezes em 2 treinos/);
  const montada = responder('Como defender americana na montada?');
  assert.equal(montada.contexto.id, 'ES52'); // defesa da própria posição, nunca a dos 100 kg
});

test('professor responde a perguntas de seguimento com as fichas vinculadas', () => {
  const { contexto } = responder('Estou tomando muito single leg');
  assert.equal(contexto.id, 'NE08');
  assert.deepEqual(responder('Passo a passo', {}, contexto).passos, tecnica('NE08').passos);
  assert.ok(responder('Erro comum', {}, contexto).texto.includes(tecnica('NE08').erro_comum));
  assert.equal(responder('E depois?', {}, contexto).contexto.id, 'NE03');
  const dupla = responder('Como defender double leg?');
  assert.equal(dupla.contexto.id, 'Q11');
  assert.equal(responder('Outra opção', {}, dupla.contexto).contexto.id, 'Q12');
  const ataque = responder('Como fazer triângulo?');
  assert.deepEqual(responder('Como defender?', {}, ataque.contexto).fontes.map(t => t.id), ['S17','S18']);
});

test('professor não improvisa uma técnica diante de dor ou de uma pergunta desconhecida', () => {
  const r = responder('Torci o joelho e sinto dor no single leg');
  assert.match(r.texto, /avaliação médica/);
  assert.equal(r.fontes, undefined);
  for (const q of ['???','xyzwq123']) assert.match(responder(q).texto, /Não encontrei/);
});

test('orientação personalizada explica erros do quiz e mantém o contexto da técnica', () => {
  const estado = { analises: [{ data, tecnicaId:'G05', acertos:2, total:5 }] };
  const r = responder('O que estudar hoje?', estado);
  assert.equal(r.contexto.id, 'G05');
  assert.match(r.amostra, /2 de 5/);
  assert.deepEqual(responder('Passo a passo', estado, r.contexto).passos, tecnica('G05').passos);
});

test('professor distingue ausência de defesa no catálogo e defesa a estudar', () => {
  const guia = base.guias.find(g=>g.defende?.length===1 && base.tecnicas.find(t=>t.id===g.defende[0])?.modalidade!=='nogi' && !base.tecnicas.find(t=>t.id===g.defende[0]).ligacoes.some(l=>l.tipo==='defesa'));
  const estado = { progresso: {G05:{dominada:true}, [guia.defende[0]]:{dominada:true}} };
  const r = responder('Quais são minhas lacunas?', estado);
  assert.equal(r.contexto.ataque,'G05');
  assert.equal(r.contexto.id,'S17');
  assert.deepEqual(responder('Erro comum', estado, r.contexto).fontes,[tecnica('S17')]);
  delete estado.progresso.G05;
  const falta = responder('Meu ponto fraco', estado);
  assert.equal(falta.contexto, undefined);
  assert.match(falta.texto,/guia/i);
  assert.equal(falta.guia.id,guia.id);
  assert.match(responder('Sinto dor, quais são minhas lacunas?', estado).texto,/avaliação médica/);
});
