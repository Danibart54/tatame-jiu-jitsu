import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base } from '../../public/js/nucleo/dados.js';
import { comparar, resumoDaSemana, semanaDoResumo } from '../../public/js/regras/semana.js';
import { entenderTreino, preencher } from '../../public/js/regras/fala.js';
import { conferirResposta, escolherFichas, foraDasFichas, historicoCurto, MAX_FICHAS, montarPedido } from '../../public/js/regras/professor-ia.js';
import worker, { lerPedido, lerResposta, mensagens, MODELOS, pensar } from '../../nuvem/professor/worker.mjs';
import { avisoDaVez } from '../../nuvem/lembrete/worker.mjs';

const t = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url)));
Object.assign(base, t, { porId: new Map(t.tecnicas.map((x) => [x.id, x])) });
const treino = (id, data, extra) => ({ id, data, tipos: ['rola'], tecnicaIds: [], duracaoMin: 60, ...extra });
const quiz = (id, data, tecnicaId, acertos, extra) => ({ id, data, ts: Date.parse(data), tecnicaId, acertos, total: 5, ...extra });
const HOJE = '2026-12-27'; // domingo
const SEG = '2026-12-21';
const estado = {
  treinos: [
    treino('a', '2026-12-20'), treino('b', SEG, { duvidas: 'segredo do caderno', placar: { eu: [{ resultado: 'raspagem', tecnicaId: 'R01' }], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G02' }] } }),
    treino('c', HOJE, { dor: 'sim', dorLocal: 'joelho', rolas: { detalhes: [{ apelido: 'Fulano', eventos: [] }] }, placar: { eu: [], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G02' }, { resultado: 'passagem' }] } }), treino('d', '2026-12-28'),
  ],
  analises: [quiz('1', '2026-12-22', 'S01', 2), quiz('2', '2026-12-24', 'S01', 5), quiz('3', '2026-12-23', 'S04', 3, { revisao: true })], caderno: [{ id: 'n', data: SEG, texto: 'anotação íntima', tecnicaIds: [] }], perfil: { faixa: 'branca', estilo: '' },
};

test('semana: fecha no domingo, e nos outros dias mostra a última que fechou', () => {
  assert.equal(semanaDoResumo(HOJE), SEG);
  assert.equal(semanaDoResumo('2026-12-28'), SEG);
  assert.equal(semanaDoResumo('2026-12-26'), '2026-12-14');
});
test('semana: conta só os sete dias, e quem errou e depois acertou não aparece como esquecido', () => {
  const r = resumoDaSemana(estado, base.tecnicas, SEG, HOJE);
  assert.deepEqual([r.n.treinos, r.n.minutos, r.n.fiz, r.n.sofri, r.antes.treinos], [2, 120, 1, 3, 1]);
  assert.deepEqual(r.sofridas, [{ id: 'G02', n: 2 }]);
  assert.deepEqual(r.fracas.map((x) => x.id), ['S04']);
  assert.deepEqual(r.funcionou.map((x) => x.id), ['R01']);
  assert.equal(r.duvidas.length, 1);
  assert.ok(base.porId.has(r.prioridade.id));
  assert.equal(comparar(r), '1 treino a mais que na semana anterior.');
  const nada = resumoDaSemana({}, base.tecnicas, SEG, HOJE);
  assert.ok(nada.vazia); assert.equal(comparar(nada), '');
});

const lances = (f) => entenderTreino(f).eventos.map((e) => `${e.lado}:${e.resultado}:${e.vezes}`);
test('fala: separa quem fez, o quê e quantas vezes, com ou sem vírgula', () => {
  for (const [f, esperado] of [
    ['Tomei armlock da guarda, raspei duas vezes', ['sofri:finalizacao:1', 'eu:raspagem:2']],
    ['tomei triângulo da guarda fechada raspei duas vezes passei a guarda e finalizei com mata leão', ['sofri:finalizacao:1', 'eu:raspagem:2', 'eu:passagem:1', 'eu:finalizacao:1']],
    ['pegaram minhas costas e me finalizaram com mata-leão', ['sofri:costas:1', 'sofri:finalizacao:1']],
    ['tomei as costas dele', ['eu:costas:1']], ['me rasparam 3 vezes', ['sofri:raspagem:3']], ['ele passou minha guarda duas vezes', ['sofri:passagem:2']],
    ['derrubei com double leg', ['eu:queda:1']], ['tomei uma queda', ['sofri:queda:1']], ['raspei o cara de 100 quilos', ['eu:raspagem:1']], ['peguei um arco e flecha', ['eu:finalizacao:1']],
  ]) assert.deepEqual(lances(f), esperado, f);
});
test('fala: tentativa, negação e conversa não viram ponto', () => {
  for (const f of ['quase finalizei no armlock', 'não consegui raspar ninguém', 'tentei passar a guarda', 'defendi o triângulo', 'aprendi uma saída nova da montada', 'passei mal', 'tomei água', 'peguei o ônibus', '']) assert.deepEqual(lances(f), [], f);
  assert.ok(entenderTreino('quase finalizei no armlock').sobras.length, 'o que não entendeu volta para a pessoa');
});
test('fala: golpe sem posição pergunta em vez de escolher', () => {
  const [com] = entenderTreino('tomei armlock da guarda').eventos, [sem] = entenderTreino('tomei kimura').eventos;
  assert.equal(com.tecnicaId, 'G02');
  assert.ok(!sem.tecnicaId && sem.opcoes.length > 1 && sem.opcoes.every((id) => base.porId.get(id).objetivo_tipo === 'finalizar'));
});
test('fala: duração, kimono, intensidade e dor; preencher soma sem apagar', () => {
  const lido = entenderTreino('Treino de uma hora e meia sem kimono, foi pesado. Machuquei o joelho direito. Raspei duas vezes');
  assert.deepEqual(lido.campos, { duracaoMin: '90', kimono: 'nogi', intensidade: 'forte', dor: 'sim', dorLocal: 'joelho direito' });
  const antes = { tipos: ['aula'], funcionou: 'x', placar: { inicio: 'pe', eu: [{ resultado: 'queda' }], sofri: [] } }, d = preencher(antes, lido);
  assert.deepEqual([d.placar.eu.map((x) => x.resultado), d.placar.inicio, d.tipos, d.funcionou], [['queda', 'raspagem', 'raspagem'], 'pe', ['aula', 'rola'], 'x']);
  assert.equal(antes.placar.eu.length, 1, 'não mexe no original');
  assert.equal(entenderTreino('1h30 de treino leve, sem dor').campos.duracaoMin, '90');
});

test('professor com IA: não sai do aparelho nada pessoal', () => {
  const p = montarPedido('Como paro de tomar armlock da guarda?', estado, HOJE), texto = JSON.stringify(p);
  for (const x of ['segredo', 'íntima', 'Fulano', '2026-']) assert.ok(!texto.includes(x), x);
  assert.ok(!/joelho|dor\b/.test(JSON.stringify(p.historico)), 'dor não vai');
  assert.deepEqual(historicoCurto(estado, HOJE).finalizado_por, [{ tecnica: base.porId.get('G02').nome, vezes: 2 }]);
  assert.ok(p.fichas.length && p.fichas.length <= MAX_FICHAS && texto.length < 40000);
  assert.ok(p.fichas.some((f) => f.id === 'S15'), 'leva a defesa');
  assert.ok(!texto.includes('enunciado') && !texto.includes('correta'), 'quiz não vai');
  assert.equal(montarPedido('Estou com dor no joelho', estado, HOJE), null, 'dor tem resposta fixa');
  assert.ok(escolherFichas('Por que sempre perco a meia guarda?', estado, HOJE).filter((f) => /^Meia guarda/i.test(f.posicao_partida)).length >= 3);
});
test('professor com IA: técnica de fora das fichas derruba a resposta', () => {
  const p = montarPedido('Como paro de tomar armlock da guarda?', estado, HOJE), ok = { resposta: 'Junte as mãos e empilhe antes de tirar o braço da chave.', acao: 'Treine o empilhamento.', fichas: ['S15'] };
  assert.equal(conferirResposta(ok, p).fontes[0].id, 'S15');
  assert.equal(conferirResposta({ ...ok, resposta: ok.resposta + ' Depois entre no berimbolo.' }, p), null);
  assert.deepEqual(foraDasFichas('Use a omoplata.', p), ['omoplata']);
  const m = montarPedido('Como sair da montada?', estado, HOJE);
  assert.deepEqual(foraDasFichas('Use a barrigada (upa) ou a saída de cotovelo.', m), [], 'nome entre parênteses na ficha vale');
  assert.equal(conferirResposta({ ...ok, resposta: 'Use a barrigada (S01) prendendo o braço dele.', fichas: ['S01'] }, m).texto, 'Use a barrigada prendendo o braço dele.');
  for (const ruim of [{ ...ok, fichas: ['G99'] }, { ...ok, fichas: [] }, { ...ok, resposta: '' }, null, {}]) assert.equal(conferirResposta(ruim, p), null);
});
test('servidor do professor: só passa o combinado, só volta ficha enviada, e a cota para os outros modelos', async () => {
  const p = lerPedido({ ...montarPedido('Como paro de tomar armlock?', estado, HOJE), email: 'x@y.z', historico: { treinos: 3, segredo: 'não', finalizado_por: [{ tecnica: 'Kimura', vezes: '2', nota: 'não' }] } });
  assert.ok(!JSON.stringify(mensagens(p)).includes('não"') && !JSON.stringify(p).includes('x@y.z'));
  assert.throws(() => lerPedido({ pergunta: 'x', fichas: [] })); assert.throws(() => lerPedido({ pergunta: '', fichas: p.fichas })); assert.throws(() => lerPedido(null));
  assert.deepEqual(lerResposta('```json\n{"resposta":"a","acao":"b","fichas":["S15","ZZ99"]}\n```', p), { resposta: 'a', acao: 'b', fichas: ['S15'] });
  assert.throws(() => lerResposta('sem json', p)); assert.throws(() => lerResposta('{"resposta":"a","fichas":["ZZ99"]}', p));
  let n = 0;
  await assert.rejects(pensar({ run: async () => { n++; throw Error('out of neurons'); } }, p), /cota/); assert.equal(n, 1);
  n = 0; const r = await pensar({ run: async () => { n++; if (n < 3) throw Error('modelo aposentado'); return { response: '{"resposta":"ok","fichas":["S15"]}' }; } }, p); assert.equal(n, MODELOS.length); assert.equal(r.resposta, 'ok');
  const env = { AI: { run: () => { throw Error('não chega aqui'); } }, USO: { get: async () => null, put: async () => {} } };
  assert.equal((await worker.fetch(new Request('https://p.x/perguntar', { method: 'POST', headers: { Origin: 'https://exemplo.com' } }), env)).status, 403);
  assert.equal((await worker.fetch(new Request('https://p.x/perguntar', { method: 'POST', headers: { Origin: 'https://jiu-jitsu-machine.web.app' } }), env)).status, 401);
});

test('aviso de domingo: só para quem pediu, uma vez, mesmo com o dia cumprido', () => {
  const m = { hora: '20:00', fuso: 'America/Sao_Paulo', semana: true, feito: HOJE }, as = (d, h) => Date.parse(`${d}T${h}:00-03:00`);
  assert.deepEqual(avisoDaVez(m, as(HOJE, '20:05')), { dia: HOJE, tipo: 'semana' });
  assert.equal(avisoDaVez({ ...m, enviado: HOJE }, as(HOJE, '20:10')), null);
  assert.equal(avisoDaVez({ ...m, semana: undefined }, as(HOJE, '20:05')), null);
  assert.equal(avisoDaVez(m, as(HOJE, '19:00')), null);
  assert.deepEqual(avisoDaVez(m, as('2026-12-28', '20:05')), { dia: '2026-12-28', tipo: 'dia' });
});

test('plano semanal usa defesa vinculada, preserva a revisão futura e os registros', async () => {
  const {planoDaSemana} = await import('../../public/js/regras/semana.js');
  const aluno = {...estado, progresso:{S04:{revisao:{proxima:'2027-01-02'}}},analises:[]};
  const antes = JSON.stringify(aluno);
  const {plano} = planoDaSemana(aluno,t.tecnicas,HOJE);
  assert.equal(plano[0].id,'S15');
  assert.equal(plano.find(x=>x.tipo==='revisao').data,'2027-01-02');
  assert.equal(new Set(plano.map(x=>x.id)).size,plano.length);
  assert.equal(JSON.stringify(aluno),antes);
});

test('exame respeita disponibilidade e compara acertos por posição sem incluir o futuro', async () => {
  const {planoDaSemana} = await import('../../public/js/regras/semana.js');
  const aluno = {config:{exame:{desde:SEG,data:'2026-12-31',dias:[1,3]}},
    analises:[quiz('1','2026-11-01','G02',1),quiz('2',HOJE,'G02',4),quiz('3','2026-12-28','G02',0)]};
  const r=planoDaSemana(aluno,t.tecnicas,HOJE);
  assert.deepEqual(r.plano.map(x=>x.data),['2026-12-28','2026-12-30']);
  assert.equal(r.plano[0].tipo,'exame');
  assert.equal(r.evolucao[0].variacao,60);
  assert.equal(r.evolucao[0].total,5);
});
test('fala: aula, dúvida, o que não saiu e o corpo vão cada um para o seu campo', () => {
  const r = entenderTreino('Treinei uma hora e meia, o professor passou raspagem de gancho e mostrou a pegada na calça, raspei duas vezes, tentei kimura do 100 kg e não deu certo, travei na montada, fiquei com dúvida em como segurar a manga e saí cansado');
  assert.deepEqual(r.eventos.map((e) => `${e.lado}:${e.resultado}:${e.vezes}`), ['eu:raspagem:2'], 'o professor passar uma técnica não é passagem sofrida');
  assert.equal(r.campos.duracaoMin, '90');
  assert.match(r.campos.caderno, /^O professor passou raspagem de gancho e mostrou a pegada na calça$/);
  assert.match(r.campos.duvidas, /como segurar a manga$/);
  assert.match(r.campos.naoFuncionou, /kimura/); assert.deepEqual(r.campos.naoFuncionouIds, ['L02']);
  assert.deepEqual([r.campos.dificuldades, r.campos.energia, r.sobras], [['Montada'], 0, []]);
  assert.deepEqual(entenderTreino('dormi mal').campos, { sono: 0 });
  assert.equal(entenderTreino('não entendi a saída de quadril. passei a guarda').eventos.length, 1);
  assert.deepEqual(lances('passaram minha guarda e me rasparam'), ['sofri:passagem:1', 'sofri:raspagem:1']);
  for (const x of ['', '...', 'dúvida', 'o professor passou', 'não', 'tentei', 'na aula vimos']) assert.doesNotThrow(() => entenderTreino(x), x);
  const d = preencher({ tipos: ['aula'], duvidas: 'Antiga.', naoFuncionouIds: ['P01'], rolas: { faixas: [], dificuldades: ['Costas'], tentativas: [] }, placar: { eu: [], sofri: [] } }, r);
  assert.match(d.duvidas, /^Antiga\. Fiquei com dúvida/); assert.deepEqual([d.naoFuncionouIds, d.rolas.dificuldades, d.corpo, d.tipos], [['P01', 'L02'], ['Costas', 'Montada'], { energia: 0 }, ['aula', 'rola']]);
});

import { agendaProfessor } from '../../public/js/regras/semana.js';
import { inicioSemana } from '../../public/js/nucleo/datas.js';
test('agenda respeita escolhas, calendário do exame e semanas em pausa',()=>{
  const data='2027-01-04';
  const estado={config:{exame:{desde:data,data:'2027-02-01',dias:[1,3,5]}},planos:{[data]:{tecnicaId:'M01'}},progresso:{},analises:[],treinos:[]};
  const agenda=agendaProfessor(estado,base.tecnicas,data);
  assert.ok(agenda.length>0);
  assert.ok(agenda.every(x=>x.id!=='M01' && ['2027-01-06','2027-01-08'].includes(x.data)));
  assert.equal(new Set(agenda.map(x=>x.data)).size,agenda.length);
  assert.deepEqual(agendaProfessor({...estado,pausas:{[inicioSemana(data)]:{ativa:true}}},base.tecnicas,data),[]);
});
