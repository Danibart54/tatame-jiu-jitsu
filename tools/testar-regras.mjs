// Testa as regras do app com um relógio simulado: node tools/testar-regras.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// Relógio controlável
const DataReal = Date;
let agora = new DataReal(2026, 11, 14, 10).getTime(); // segunda, 14/12/2026
globalThis.Date = class extends DataReal {
  constructor(...a) { super(...(a.length ? a : [agora])); }
  static now() { return agora; }
};
const avancarDias = (n) => { agora += n * 86400000; };

// Armazenamento em memória
let salvo = null;
const arm = { carregar: () => salvo, salvar: (e) => { salvo = JSON.parse(JSON.stringify(e)); return true; } };

const { base, buscar, guiasDefesa } = await import('../public/js/nucleo/dados.js');
const t = JSON.parse(readFileSync(new URL('../public/data/tecnicas.json', import.meta.url)));
const tr = JSON.parse(readFileSync(new URL('../public/data/trilhas.json', import.meta.url)));
Object.assign(base, t, { porId: new Map(t.tecnicas.map((x) => [x.id, x])), trilhas: tr, trilhaPorId: new Map([...tr.sequencia, ...tr.principio, ...tr.bloco].map((x) => [x.id, x])) });

const E = await import('../public/js/nucleo/estado.js');
E.iniciar(arm);
const conquistas = [];
E.aoConquistar((c) => conquistas.push(c.id));
const ok = (msg) => console.log('  ✓ ' + msg);

assert.equal(buscar(' p01 ')[0].id, 'P01');
assert.ok(buscar('joelhos guarda').some(t => t.id === 'P01'));
const videoId = base.tecnicas[0].videos[0].youtube_id;
const relacionadas = base.tecnicas.filter(t => t.videos.some(v => v.youtube_id === videoId));
for (const termo of [videoId, 'https://youtu.be/' + videoId + '?t=10', 'https://www.youtube.com/watch?v=' + videoId]) {
  assert.deepEqual(buscar(termo), relacionadas);
}
ok('busca por ID, palavras e vídeo');
{
  const pessoal = 'abcdefghijk';
  const [a, b] = base.tecnicas;
  const videosCustom = { [a.id]: pessoal, [b.id]: pessoal };
  assert.deepEqual(buscar('https://youtu.be/' + pessoal, 30, videosCustom), [a, b]);
  assert.deepEqual(buscar(pessoal, 1, videosCustom), [a]);
  assert.deepEqual(buscar(pessoal), []);
  assert.deepEqual(buscar(videoId, 30, { [a.id]: videoId }), relacionadas);
  ok('link pessoal só aparece com o mapa local, respeita o limite e não duplica a ficha');
}
console.log('Revisão espaçada');
let r = E.registrarAnalise({ tecnicaId: 'S01', acertos: 3, total: 5, modo: 'trilha' });
assert.equal(r.aprovada, false);
assert.equal(E.progresso('S01').revisao.proxima, '2026-12-15');
ok('3/5 reprova e agenda revisão para amanhã');
assert.deepEqual(E.revisoesPendentes(), []);
avancarDias(1);
assert.deepEqual(E.revisoesPendentes(), ['S01']);
ok('revisão aparece como pendente no dia seguinte');
r = E.registrarAnalise({ tecnicaId: 'S01', acertos: 4, total: 5, modo: 'revisoes' });
assert.equal(r.aprovada, true);
assert.deepEqual(E.progresso('S01').revisao, { etapa: 2, proxima: '2027-01-14' });
assert.equal(E.feita('S01'), true);
assert.equal(E.descansaAte('S01'), '2027-01-14');
avancarDias(29);
assert.deepEqual(E.revisoesPendentes(), [], 'passou com 4: nada por 30 dias');
avancarDias(1);
assert.deepEqual(E.revisoesPendentes(), ['S01']);
assert.equal(E.descansaAte('S01'), null);
E.registrarAnalise({ tecnicaId: 'S01', acertos: 4, total: 5, modo: 'revisoes' });
assert.equal(E.progresso('S01').dominada, true);
assert.equal(E.progresso('S01').revisao, null);
ok('4/5 conta como feita e descansa 30 dias; passar de novo depois disso domina');
E.registrarAnalise({ tecnicaId: 'S01', acertos: 2, total: 5, modo: 'avulsa' });
assert.equal(E.dominada('S01'), false);
ok('errar depois volta a posição para revisão');

console.log('Sequência de análises 3 → 5 → 7');
salvo = null; E.iniciar(arm);
const ids = base.tecnicas.map((x) => x.id);
let k = 0;
const aprovar = (n) => { for (let i = 0; i < n; i++) E.registrarAnalise({ tecnicaId: ids[k++ % 200], acertos: 5, total: 5, modo: 'desafio' }); };
aprovar(3 * 5 - 1);
assert.equal(E.tamanhoSequencia(), 3);
aprovar(1);
assert.equal(E.tamanhoSequencia(), 5);
ok('após 5 sequências de 3, passa a exigir 5');
aprovar(5 * 5);
assert.equal(E.tamanhoSequencia(), 7);
aprovar(7 * 10);
assert.equal(E.tamanhoSequencia(), 7);
ok('após 5 sequências de 5, passa a 7 (máximo)');
assert.ok(conquistas.includes('nivel-5') && conquistas.includes('nivel-7') && conquistas.includes('analises-100'));
ok('conquistas de sequência e de 100 análises');

console.log('Meta semanal e semanas cumpridas');
salvo = null; E.iniciar(arm);
agora = new DataReal(2026, 10, 2, 10).getTime(); // segunda 02/11
for (let s = 0; s < 4; s++) {
  for (let d = 0; d < 4; d++) {
    if (d < 3) E.salvarTreino({ data: new Date().toISOString().slice(0, 10).replace(/.*/, () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }), tipo: 'aula', duracaoMin: '60', naoFuncionouIds: [] });
    E.registrarAnalise({ tecnicaId: 'F01', acertos: 5, total: 5, modo: 'avulsa' });
    avancarDias(1);
  }
  avancarDias(3);
}
// agora estamos na segunda 30/11, semana nova sem nada
assert.equal(E.resumoSemana().treinos, 0);
assert.equal(E.sequenciaSemanas(), 4);
assert.equal(E.semanasCumpridas(), 4);
assert.ok(conquistas.includes('semanas-4') && conquistas.includes('treinos-10'));
ok('4 semanas cumpridas seguidas (3 treinos + 4 dias de estudo), conquistas de 4 semanas e 10 treinos');
avancarDias(7);
assert.equal(E.sequenciaSemanas(), 0);
ok('uma semana sem cumprir zera a sequência');
{
  const passada = (() => { const x = new Date(); x.setDate(x.getDate() - 7); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; })();
  const dias = JSON.stringify(E.sequenciaDias());
  assert.ok(E.pausarSemana('viagem', passada));
  assert.equal(E.sequenciaSemanas(), 4);
  assert.equal(E.semanasCumpridas(), 4);
  assert.equal(JSON.stringify(E.sequenciaDias()), dias);
  assert.equal(E.pausarSemana('viagem', '2026-11-02'), false);
  assert.equal(E.pausarSemana('preguica', passada), false);
  const comPausa = JSON.parse(JSON.stringify(E.obter()));
  const semPausa = { ...comPausa, pausas: {}, atualizadoEm: '2099-01-01T00:00:00Z' };
  assert.deepEqual(E.mesclar(comPausa, semPausa).pausas, comPausa.pausas);
  avancarDias(0.01);
  E.pausarSemana(null, passada);
  assert.equal(E.sequenciaSemanas(), 0);
  assert.equal(E.mesclar(comPausa, E.obter()).pausas[passada].ativa, false);
  ok('semana em pausa não soma nem zera, não mexe nos dias, e a retirada vale nos dois aparelhos');
}

console.log('Conquista por bloco e prontidão para o exame');
salvo = null; E.iniciar(arm);
const dominar = (id) => {
  E.registrarAnalise({ tecnicaId: id, acertos: 5, total: 5, modo: 'avulsa' });
  avancarDias(30); E.registrarAnalise({ tecnicaId: id, acertos: 5, total: 5, modo: 'revisoes' });
  avancarDias(-30);
  assert.equal(E.dominada(id), true, id);
};
base.tecnicas.filter((x) => x.bloco === 8).forEach((x) => dominar(x.id));
assert.ok(conquistas.includes('bloco-8'));
ok('dominar as 15 técnicas da Montada dá “Dominou Montada”');
assert.equal(E.prontidaoExame().pronto, false);
base.tecnicas.filter((x) => x.obrigatoria).forEach((x) => E.registrarAnalise({ tecnicaId: x.id, acertos: 5, total: 5, modo: 'avulsa' }));
assert.equal(E.prontidaoExame().faltam.length, 0);
assert.equal(E.prontidaoExame().pronto, true);
ok('6 obrigatórias feitas + acerto ≥ 85% = pronto pela regra do roteiro');

console.log('Treino: o que não funcionou vai para a revisão');
E.salvarTreino({ data: '2026-12-01', naoFuncionouIds: ['G05'], plano: { tecnicaId: 'G02', tentou: 'sim', funcionou: 'nao' } });
assert.ok(E.progresso('G05').revisao && E.progresso('G02').revisao);
ok('técnica marcada e técnica planejada que não funcionou entram na fila');

console.log('Fase de evolução');
salvo = null; E.iniciar(arm);
assert.equal(E.resumoEvolucao().total, base.tecnicas.filter((x) => x.bloco >= 11 && x.bloco <= 16).length);
E.registrarAnalise({ tecnicaId: 'RA01', acertos: 1, total: 5, modo: 'avulsa' });
E.registrarAnalise({ tecnicaId: 'S01', acertos: 5, total: 5, modo: 'avulsa' });
assert.equal(E.prontidaoExame().acerto, 1);
assert.equal(E.prontidaoExame().estudadas, 1);
assert.equal(E.resumoEvolucao().estudadas, 1);
ok('erros na fase de evolução não derrubam o acerto do exame');
const { baseDoExame, faseDe } = await import('../public/js/nucleo/dados.js');
for (const tt of base.tecnicas.filter((x) => faseDe(x) === 'evolucao')) assert.ok(baseDoExame(tt).length >= 1, tt.id);
ok('todas as técnicas de evolução têm base no exame');console.log('Mobilidade');
salvo = null; E.iniciar(arm);
assert.equal(E.resumoSemana().metaMobilidade, 1);
assert.equal(E.resumoSemana().cumprida, false);
for (let i = 0; i < 3; i++) assert.equal(E.registrarMobilidade({ dificuldade: 'ok', minutos: 15 }), null);
assert.equal(E.registrarMobilidade({ dificuldade: 'facil', minutos: 15 }), 'subir');
ok('4 sessões no nível sem “difícil” sugerem subir de nível');
E.definirNivelMobilidade(2);
E.registrarMobilidade({ dificuldade: 'dificil', minutos: 20 });
assert.equal(E.registrarMobilidade({ dificuldade: 'dificil', minutos: 20 }), 'descer');
ok('2 sessões difíceis seguidas sugerem voltar um nível');
assert.equal(E.resumoSemana().mobilidade, 6);
const mobDesde = E.obter().config.mobilidadeDesde;
assert.equal(E.resumoSemana('2026-11-02').metaMobilidade, 0);
assert.ok(mobDesde >= '2026-11-30');
ok('a meta de mobilidade não muda semanas anteriores à rotina');
assert.ok(conquistas.includes('mobilidade-5'));
ok('conquista de 5 sessões de mobilidade');

console.log('Kimono e sem kimono');
const mods = new Set(base.tecnicas.map((x) => x.modalidade));
assert.deepEqual([...mods].sort(), ['ambos', 'gi', 'nogi']);
const { serveNoFoco } = await import('../public/js/nucleo/dados.js');
assert.equal(serveNoFoco(base.porId.get('G01'), 'nogi'), false);
assert.equal(serveNoFoco(base.porId.get('NE03'), 'gi'), false);
assert.equal(serveNoFoco(base.porId.get('S01'), 'nogi'), true);
E.salvarTreino({ data: '2026-12-01', kimono: 'nogi', duracaoMin: '90', naoFuncionouIds: [] });
assert.equal(E.resumoModalidades().treinos.nogi.n, 1);
assert.equal(E.resumoModalidades().treinos.nogi.horas, 1.5);
ok('gola cruzada é de kimono, snap down de sem kimono, barrigada serve aos dois; treinos separados por modalidade');

console.log('Sincronização: juntar dois aparelhos');
salvo = null; E.iniciar(arm);
E.registrarAnalise({ tecnicaId: 'S01', acertos: 5, total: 5, modo: 'avulsa' });
const tA = E.salvarTreino({ data: '2026-12-10', tipo: 'aula', naoFuncionouIds: [] });
const tB = E.salvarTreino({ data: '2026-12-11', tipo: 'rola', naoFuncionouIds: [] });
const celular = JSON.parse(JSON.stringify(E.obter()));
// No computador: apaga um treino e estuda outra técnica.
agora += 60000;
E.excluirTreino(tB.id);
E.registrarAnalise({ tecnicaId: 'S02', acertos: 4, total: 5, modo: 'avulsa' });
const computador = JSON.parse(JSON.stringify(E.obter()));
// No celular (mais tarde): registra mobilidade e um treino novo, sem ter visto o computador.
agora += 60000;
celular.mobilidade.sessoes.push({ id: 'mob1', data: '2026-12-15', nivel: 1, dificuldade: 'ok', minutos: 15, feitos: 9, total: 9 });
celular.treinos.push({ id: 'tC', data: '2026-12-15', tipo: 'aula', editadoEm: new Date().toISOString() });
celular.atualizadoEm = new Date().toISOString();
const junto = E.mesclar(computador, celular);
assert.deepEqual(junto.treinos.map((x) => x.id).sort(), [tA.id, 'tC'].sort());
assert.equal(junto.analises.length, 2);
assert.ok(junto.progresso.S02 && junto.progresso.S01);
assert.equal(junto.mobilidade.sessoes.length, 1);
ok('nada se perde: análises e treinos dos dois lados juntos, e o treino apagado continua apagado');
assert.deepEqual(E.mesclar(junto, junto).treinos.length, 2);
ok('juntar duas vezes não duplica nada');
assert.equal(E.receberDeFora(celular), true);
assert.equal(E.obter().treinos.length, 2);
assert.equal(E.receberDeFora(celular), false);
ok('receber do outro aparelho atualiza uma vez e depois não muda mais');

console.log('Treino: várias posições e aula + rola');
salvo = { treinos: [{ id: 'velho', data: '2026-12-01', tipo: 'rola', tecnicaId: 'S01', naoFuncionouIds: [] }] };
E.iniciar(arm);
const velho = E.obter().treinos[0];
assert.deepEqual([velho.tipos, velho.tecnicaIds, 'tipo' in velho, 'tecnicaId' in velho], [['rola'], ['S01'], false, false]);
ok('treino antigo (um tipo, uma posição) é convertido sem perder nada');
const novoT = E.salvarTreino({ data: '2026-12-02', tipos: ['aula', 'rola'], tecnicaIds: ['S01', 'G05'], funcionouRola: 'Raspagem de gancho', naoFuncionouIds: [] });
assert.deepEqual([novoT.tipos, novoT.tecnicaIds, novoT.funcionouRola], [['aula', 'rola'], ['S01', 'G05'], 'Raspagem de gancho']);
ok('treino com aula + rola, duas posições e o que funcionou no rola');

console.log('Sequência de dias (ofensiva)');
salvo = null;
E.iniciar(arm);
const analisar = (id, modo) => E.registrarAnalise({ tecnicaId: id, acertos: 4, total: 5, modo });
// Dia 1: meta de 3 análises misturando modos (a mesma posição refeita conta uma vez)
analisar('S01', 'pre-aula'); analisar('G05', 'desafio'); analisar('G05', 'desafio');
assert.equal(E.sequenciaDias().hojeFeito, false);
analisar('F01', 'avulsa');
assert.deepEqual([E.sequenciaDias().atual, E.sequenciaDias().hojeFeito], [1, true]);
ok('3 análises de qualquer modo contam o dia (refazer a mesma não conta duas vezes)');
// Dia 2: só uma aula registrada
avancarDias(1);
assert.deepEqual([E.sequenciaDias().atual, E.sequenciaDias().emRisco], [1, true]);
E.salvarTreino({ data: (await import('../public/js/nucleo/datas.js')).hoje(), tipos: ['aula'], naoFuncionouIds: [] });
assert.equal(E.sequenciaDias().atual, 2);
ok('registrar uma aula também conta; antes disso a sequência fica "em risco", sem zerar');
// Pula um dia: perde um, sem zerar, e o recorde fica
avancarDias(2);
analisar('F02', 'desafio');
assert.deepEqual([E.sequenciaDias().atual, E.sequenciaDias().recorde, E.sequenciaDias().perdidos], [1, 2, 1]);
ok('um dia sem nada tira um da ofensiva, sem zerar, e o recorde continua 2');
// Registrar treino no dia que passou não recupera a sequência (sem escudo)
const { hoje: hojeT, somarDias: somarT } = await import('../public/js/nucleo/datas.js');
const ontem = somarT(hojeT(), -1);
const retro = E.salvarTreino({ data: ontem, tipos: ['aula'], naoFuncionouIds: [] });
assert.equal(E.contaNaSequencia(retro), false);
assert.equal(E.diaCumprido(ontem), false);
const editado = E.salvarTreino({ ...retro, funcionou: 'editei depois' });
assert.equal(editado.criadoEm, retro.criadoEm);
assert.equal(E.contaNaSequencia({ data: ontem }), true); // treino antigo, sem criadoEm, continua valendo
ok('treino registrado depois do dia não conta; editar não muda a data de criação');

console.log('Sincronização protegida');
{
  const base0 = JSON.parse(JSON.stringify(E.obter()));
  const novoApp = { ...base0, atualizadoEm: '2099-01-01T00:00:00.000Z', campoNovo: { x: 1 } };
  const appVelho = { ...base0, atualizadoEm: '2099-02-01T00:00:00.000Z' }; // salvou por último, sem campoNovo
  assert.deepEqual(E.mesclar(novoApp, appVelho).campoNovo, { x: 1 });
  ok('aparelho com app antigo salvando por último não apaga campo criado por app mais novo');
  assert.throws(() => E.mesclar(base0, { ...base0, versao: E.VERSAO_ESTADO + 1 }), (e) => e.code === 'versao-nova');
  ok('progresso de formato mais novo não é reescrito por app antigo');
}

console.log('Técnicas unidas (redirecionamento de id)');
{
  salvo = null;
  E.iniciar(arm);
  E.registrarAnalise({ tecnicaId: 'F08', acertos: 5, total: 5, modo: 'desafio' });
  E.registrarAnalise({ tecnicaId: 'P01', acertos: 3, total: 5, modo: 'desafio' });
  E.salvarTreino({ data: '2026-12-01', tipos: ['aula'], tecnicaIds: ['F08', 'P01'], naoFuncionouIds: ['F08'] });
  E.aplicarRedirecionamentos({ F08: 'P01' });
  const e = E.obter();
  assert.equal(e.progresso.F08, undefined);
  assert.deepEqual([e.progresso.P01.tentativas, e.progresso.P01.acertos], [2, 8]);
  assert.ok(e.analises.every((a) => a.tecnicaId === 'P01'));
  assert.deepEqual(e.treinos.at(-1).tecnicaIds, ['P01']);
  // Um aparelho antigo que ainda tem F08 é convertido ao mesclar
  const velhoAparelho = { ...JSON.parse(JSON.stringify(e)), atualizadoEm: '2099-01-01T00:00:00.000Z', progresso: { F08: { tentativas: 1, aprovacoes: 1, acertos: 5, perguntas: 5, revisao: null, dominada: false } } };
  assert.equal(E.mesclar(e, velhoAparelho).progresso.F08, undefined);
  E.aplicarRedirecionamentos({});
  ok('F08 → P01: tentativas e acertos somados, análises e treinos passam para P01, sem perder nada');
}

console.log('Trilhas: cada técnica liga à seguinte');
for (const s of tr.sequencia) for (let i = 1; i < s.ids.length; i++) assert.ok(base.porId.get(s.ids[i - 1]).conexoes.includes(s.ids[i]), `${s.id}: ${s.ids[i - 1]}→${s.ids[i]}`);
ok(`${tr.sequencia.length} trilhas por sequência sem saltos sem conexão`);

// ---------- Onda 1 do conselho (itens 1 a 6) ----------
const { hoje: hojeO, somarDias: somarO } = await import('../public/js/nucleo/datas.js');

console.log('Item 1: revisão volta no que você errou');
{
  salvo = null; E.iniciar(arm);
  // Ficha mista: a situação nova tem id próprio e os itens antigos continuam usando o índice.
  // Todas as fichas da base já têm quiz com ids, então a ficha mista é montada aqui.
  const modelo = base.tecnicas.find((t) => t.perguntas.length >= 7 && t.id !== 'S01');
  const T = modelo.id;
  const tF = { ...modelo, perguntas: modelo.perguntas.slice(0, 7).map(({ id, ...p }, i) => (i ? p : { ...p, id: `${T}-aplicacao-1` })) };
  assert.equal(E.chavePergunta(tF, 0), `${T}-aplicacao-1`);
  assert.equal(E.chavePergunta(tF, 3), `${T}#3`);
  E.registrarAnalise({ tecnicaId: T, acertos: 3, total: 5, modo: 'avulsa', perguntas: [E.chavePergunta(tF, 0), `${T}#2`, `${T}#3`, `${T}#4`, `${T}#5`], erradas: [`${T}#2`, `${T}#5`] });
  for (let n = 0; n < 20; n++) {
    const q = E.montarQuiz(tF);
    assert.equal(q.length, 5);
    assert.deepEqual(q.slice(0, 2).map((p) => p.chave).sort(), [`${T}#2`, `${T}#5`]);
    assert.equal(q.some((p) => p.chave === `${T}#1`), true); // a que ainda não apareceu vem antes das já vistas
  }
  ok('template: a próxima tentativa começa pelas 2 erradas (índice) e depois pelas que não apareceram');
  // Técnica com id nas perguntas
  const tS = base.porId.get('S01');
  E.registrarAnalise({ tecnicaId: 'S01', acertos: 4, total: 5, modo: 'avulsa', perguntas: ['S01-Q1', 'S01-Q2', 'S01-Q3', 'S01-Q4', 'S01-Q5'], erradas: ['S01-Q4'] });
  assert.equal(E.montarQuiz(tS)[0].chave, 'S01-Q4');
  assert.deepEqual(E.erradasDaUltima('S01'), ['S01-Q4']);
  ok('pergunta com id: a errada (S01-Q4) abre a próxima tentativa');
  assert.equal(E.montarQuiz(tS).some((p) => p.vizinha), false);
  // Passou e completou os 30 dias de descanso.
  avancarDias(1); E.registrarAnalise({ tecnicaId: 'S01', acertos: 5, total: 5, modo: 'revisoes' });
  assert.equal(E.progresso('S01').revisao.etapa, 2);
  assert.equal(E.ehRevisaoFinal('S01'), false);
  avancarDias(30);
  assert.equal(E.ehRevisaoFinal('S01'), true);
  const q7 = E.montarQuiz(tS);
  // A vizinha não foi exibida, mesmo quando compartilha o vídeo da técnica principal.
  const original = base.porId.get('P01');
  try {
    const ligada = { tecnica_relacionada: 'S01' };
    base.porId.set('P01', { ...original, perguntas: [
      { ...ligada, youtube_id: tS.videos[0].youtube_id }, { ...ligada, tipo: 'video' }, { tipo: 'objetivo' },
    ] });
    const ficha = { ...tS, perguntas: tS.perguntas.map(p => ({ ...p, tecnica_relacionada: 'P01' })) };
    for (const youtubeId of [null, tS.videos[0].youtube_id]) {
      const sorteio = E.montarQuiz(ficha, { youtubeId });
      assert.equal(sorteio.length, 5);
      assert.equal(sorteio.find(p => p.vizinha)?.chave, 'P01#2');
    }
    base.porId.get('P01').perguntas.pop();
    const semVizinha = E.montarQuiz(ficha);
    assert.equal(semVizinha.length, 5);
    assert.ok(semVizinha.every(p => !p.vizinha));
  } finally {
    base.porId.set('P01', original);
  }
  ok('a volta de 30 dias usa pergunta geral da vizinha ou completa com a própria técnica');
  assert.equal(q7.length, 5);
  const viz = q7.filter((p) => p.vizinha);
  assert.equal(viz.length, 1);
  const vizinhasOk = new Set([...tS.perguntas.map((p) => p.tecnica_relacionada).filter(Boolean), tS.continuacao, ...tS.conexoes]);
  assert.ok(vizinhasOk.has(viz[0].vizinha), viz[0].vizinha);
  ok(`volta de 30 dias: 4 perguntas da técnica + 1 de vizinha (${viz[0].vizinha})`);
  // A pergunta vizinha conta: errar só ela (4/5) aprova e domina.
  const r7 = E.registrarAnalise({ tecnicaId: 'S01', acertos: 4, total: 5, modo: 'revisoes', perguntas: q7.map((p) => p.chave), erradas: [viz[0].chave] });
  assert.equal(r7.aprovada, true);
  assert.equal(E.dominada('S01'), true);
  ok('a pergunta vizinha é 1 das 5 e conta para aprovar');
  // Análise antiga, sem a lista de erradas, continua funcionando
  salvo = { analises: [{ id: 'a1', data: '2026-12-01', tecnicaId: 'F02', acertos: 2, total: 5, aprovada: false }] };
  E.iniciar(arm);
  assert.deepEqual(E.erradasDaUltima('F02'), []);
  assert.equal(E.montarQuiz(base.porId.get('F02')).length, 5);
  ok('análises antigas (sem erradas) não quebram o sorteio');
}

console.log('Item 2: só a 1ª tentativa do dia em cada posição soma na sequência');
{
  salvo = null; E.iniciar(arm);
  const r1 = E.registrarAnalise({ tecnicaId: 'G05', acertos: 5, total: 5, modo: 'avulsa' });
  const r2 = E.registrarAnalise({ tecnicaId: 'G05', acertos: 5, total: 5, modo: 'avulsa' }); // Refazer
  assert.deepEqual([r1.contaSequencia, r2.contaSequencia], [true, false]);
  assert.equal(E.obter().sequencia.progresso, 1);
  assert.equal(E.obter().analises.at(-1).treino, true);
  ok('aprovar, refazer e aprovar de novo soma 1, não 2 (o Refazer fica marcado como treino)');
  salvo = null; E.iniciar(arm);
  E.registrarAnalise({ tecnicaId: 'G06', acertos: 2, total: 5, modo: 'avulsa' });
  E.registrarAnalise({ tecnicaId: 'G06', acertos: 5, total: 5, modo: 'avulsa' }); // aprovou no Refazer
  assert.equal(E.obter().sequencia.progresso, 0);
  avancarDias(1);
  E.registrarAnalise({ tecnicaId: 'G06', acertos: 5, total: 5, modo: 'revisoes' });
  assert.equal(E.obter().sequencia.progresso, 1);
  ok('regra (A): reprovou e aprovou no Refazer não soma; no dia seguinte, a 1ª tentativa soma');
  salvo = { sequencia: { nivel: 1, progresso: 4, completasNoNivel: 2, totalCompletas: 7 }, analises: [] };
  E.iniciar(arm);
  assert.deepEqual(E.obter().sequencia, { nivel: 1, progresso: 4, completasNoNivel: 2, totalCompletas: 7 });
  ok('sequência já salva não é recalculada');
}

console.log('Item 3: Cena a cena (partidas guardadas; as escolhas estão em testes/cena.test.mjs)');
{
  salvo = null; E.iniciar(arm);
  const tS = base.porId.get('S01');
  const metaAntes = E.analisesFeitasNoDia();
  const seqAntes = JSON.stringify(E.obter().sequencia);
  const p = E.registrarCadeia({ inicio: 'S01', elos: [
    { de: 'S01', certa: tS.continuacao, escolhida: tS.continuacao, acertou: true },
    { de: tS.continuacao, certa: 'X', escolhida: 'S01', acertou: false },
  ] });
  assert.equal(p.acertos, 1);
  assert.equal(E.analisesFeitasNoDia(), metaAntes);
  assert.equal(JSON.stringify(E.obter().sequencia), seqAntes);
  assert.equal(E.diaCumprido(), false);
  assert.equal(E.obter().analises.length, 0);
  ok('a cadeia não conta para a meta do dia, nem para a sequência de análises, nem para a de dias');
  assert.equal(E.recordeCadeia(), 1);
  assert.deepEqual(E.elosFracos().map((l) => l.de), [tS.continuacao]);
  assert.equal(E.progresso(tS.continuacao).revisao ?? null, null);
  ok('guarda recorde e elos fracos; o elo errado não agenda revisão sozinho');
  // Mesclar une as partidas dos dois aparelhos pelo id
  const a = JSON.parse(JSON.stringify(E.obter()));
  const b = JSON.parse(JSON.stringify(E.obter()));
  b.cadeia.partidas.push({ id: 'outra', data: '2026-12-20', ts: 1, inicio: 'S02', elos: [], acertos: 3 });
  b.atualizadoEm = '2000-01-01T00:00:00.000Z';
  const m = E.mesclar(a, b);
  assert.equal(m.cadeia.partidas.length, 2);
  assert.equal(E.mesclar(m, m).cadeia.partidas.length, 2);
  salvo = { treinos: [] }; E.iniciar(arm);
  assert.deepEqual(E.obter().cadeia, { partidas: [] });
  ok('mesclar une as partidas pelo id; estado antigo ganha cadeia vazia');
  const elo = (acertou) => ({ de: 'S01', certa: 'S02', escolhida: acertou ? 'S02' : 'S04', acertou });
  assert.equal(E.registrarCadeia({ inicio: 'S01', elos: [true, true, false, true].map(elo) }).acertos, 2);
  assert.equal(E.registrarCadeia({ inicio: 'S01', elos: [elo(true), { ...elo(true), quase: true }, elo(true)] }).acertos, 2, 'a dica não soma nem quebra a sequência');
  E.obter().cadeia.partidas.unshift({ id: 'antiga', data: '2026-12-20', ts: 1, inicio: 'S01', elos: [elo(true), elo(true), elo(true), elo(false)], acertos: 3 });
  assert.equal(E.recordeCadeia(), 3);
  assert.equal(E.elosFracos().length, 0, 'a última escolha de S01 foi certa');
  ok('o recorde é a maior sequência certa, igual nas partidas antigas e nas novas');
}

console.log('Item 4: "Testou a técnica?" depois do treino');
{
  salvo = null; E.iniciar(arm);
  const d = hojeO();
  const tq = E.salvarTreino({ data: d, tipos: ['aula', 'rola'], naoFuncionouIds: [], plano: { tecnicaId: 'G02', testou: 'quase' } });
  assert.deepEqual([tq.plano.tentou, tq.plano.funcionou], ['sim', 'parcial']);
  assert.equal(E.progresso('G02').revisao.proxima, somarO(d, 1));
  avancarDias(1);
  assert.ok(E.revisoesPendentes().includes('G02'));
  ok('"Quase" agenda a revisão para amanhã (e preenche tentou/funcionou)');
  avancarDias(-1);
  const ts = E.salvarTreino({ data: d, tipos: ['aula'], naoFuncionouIds: [], plano: { tecnicaId: 'G03', testou: 'saiu' } });
  assert.deepEqual([ts.plano.tentou, ts.plano.funcionou], ['sim', 'sim']);
  assert.equal(E.progresso('G03').revisao ?? null, null);
  const tn = E.salvarTreino({ data: d, tipos: ['aula'], naoFuncionouIds: [], plano: { tecnicaId: 'G04', testou: 'nao' } });
  assert.equal(tn.plano.tentou, 'nao');
  assert.equal(E.progresso('G04').revisao ?? null, null);
  ok('"Saiu" e "Não tentei" só ficam registrados');
  // Técnica feita há pouco: nem "Quase", nem "não funcionou", nem golpe sofrido trazem o quiz antes dos 30 dias.
  E.registrarAnalise({ tecnicaId: 'G07', acertos: 5, total: 5, modo: 'avulsa' });
  avancarDias(1); E.registrarAnalise({ tecnicaId: 'G07', acertos: 5, total: 5, modo: 'revisoes' });
  assert.equal(E.progresso('G07').revisao.etapa, 2);
  E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: [], plano: { tecnicaId: 'G07', testou: 'quase' } });
  E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: ['G07'] });
  assert.deepEqual(E.progresso('G07').revisao, { etapa: 2, proxima: somarO(hojeO(), 30) });
  avancarDias(30); E.registrarAnalise({ tecnicaId: 'G07', acertos: 5, total: 5, modo: 'revisoes' });
  avancarDias(31); E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: ['G07'] });
  assert.deepEqual([E.dominada('G07'), E.progresso('G07').revisao.proxima], [false, somarO(hojeO(), 1)]);
  avancarDias(-61);
  ok('o treino não traz de volta o quiz que descansa; depois dos 30 dias, traz');
}

console.log('Item 6: conquista de bloco em 3 etapas');
{
  salvo = null; E.iniciar(arm);
  conquistas.length = 0;
  const blocoM = base.tecnicas.filter((x) => x.bloco === 8);
  blocoM.forEach((x) => E.registrarAnalise({ tecnicaId: x.id, acertos: 5, total: 5, modo: 'avulsa' }));
  assert.ok(conquistas.includes('bloco-8-estudou'));
  assert.ok(!conquistas.includes('bloco-8-tatame') && !conquistas.includes('bloco-8'));
  ok('Estudou: todas as técnicas do bloco aprovadas ao menos uma vez');
  const [a1, a2, a3] = blocoM.map((x) => x.id);
  E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: [], plano: { tecnicaId: a1, testou: 'saiu' } });
  E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: [], plano: { tecnicaId: a1, testou: 'quase' } });
  E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: [], plano: { tecnicaId: a2, testou: 'nao' } });
  assert.equal(E.etapasBloco(8).tentadas, 1);
  assert.ok(!conquistas.includes('bloco-8-tatame'));
  E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: [], plano: { tecnicaId: a2, testou: 'saiu' } });
  // Treino registrado depois do dia também vale.
  const retro = E.salvarTreino({ data: somarO(hojeO(), -3), tipos: ['rola'], naoFuncionouIds: [], plano: { tecnicaId: a3, testou: 'quase' } });
  assert.equal(E.contaNaSequencia(retro), false);
  assert.ok(conquistas.includes('bloco-8-tatame'));
  ok('Levou ao tatame: 3 técnicas diferentes tentadas no rola (treino registrado depois vale; "Não tentei" não)');
  const quedas = base.tecnicas.find((x) => x.bloco === 10).id;
  E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: [], plano: { tecnicaId: quedas, testou: 'saiu' } });
  assert.ok(conquistas.includes('bloco-10-tatame'));
  assert.equal(E.metaTatameBloco(2), 1);
  ok('blocos 2 e 10 pedem só 1 técnica tentada');
  // Quem já tinha a conquista antiga de bloco (id bloco-N) mantém.
  salvo = { conquistas: { 'bloco-3': '2026-10-01', 'analises-10': '2026-10-01' } };
  E.iniciar(arm);
  E.registrarAnalise({ tecnicaId: 'F01', acertos: 1, total: 5, modo: 'avulsa' });
  assert.deepEqual([E.obter().conquistas['bloco-3'], E.obter().conquistas['analises-10']], ['2026-10-01', '2026-10-01']);
  ok('quem já tem a conquista antiga de bloco (e de análises) a mantém');
  // "N análises" conta posições diferentes aprovadas.
  salvo = null; E.iniciar(arm);
  for (let n = 0; n < 12; n++) E.registrarAnalise({ tecnicaId: 'F01', acertos: 5, total: 5, modo: 'avulsa' });
  for (let n = 0; n < 9; n++) E.registrarAnalise({ tecnicaId: ids[n + 1], acertos: 2, total: 5, modo: 'avulsa' });
  assert.equal(E.posicoesAprovadas(), 1);
  assert.equal(E.obter().conquistas['analises-10'], undefined);
  for (let n = 0; n < 9; n++) E.registrarAnalise({ tecnicaId: ids[n + 1], acertos: 5, total: 5, modo: 'avulsa' });
  assert.equal(E.posicoesAprovadas(), 10);
  assert.ok(E.obter().conquistas['analises-10']);
  ok('"10 análises" só sai com 10 posições diferentes aprovadas');
}

// ---------- Onda 2 do conselho (itens 7, 8, 10 e 12) ----------
console.log('Item 7: placar do rola');
{
  salvo = null; E.iniciar(arm);
  const tp = E.salvarTreino({ data: hojeO(), tipos: ['aula', 'rola'], naoFuncionouIds: [], placar: {
    inicio: 'baixo', eu: [{ resultado: 'raspagem', tecnicaId: 'R01' }, { resultado: 'finalizacao' }, { resultado: 'inventado' }], sofri: [{ resultado: 'passagem', tecnicaId: '' }],
  } });
  assert.deepEqual(tp.placar, { inicio: 'baixo', eu: [{ resultado: 'raspagem', tecnicaId: 'R01' }, { resultado: 'finalizacao' }], sofri: [{ resultado: 'passagem' }] });
  ok('placar guarda o começo e os resultados dos dois lados (resultado inválido e técnica vazia saem)');
  const vazio = E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: [], placar: { inicio: '', eu: [], sofri: [] } });
  assert.equal('placar' in vazio, false);
  assert.equal(E.normalizarPlacar({ inicio: 'lado', eu: [], sofri: [] }), null);
  ok('placar vazio não é gravado');
  const golpe = { resultado: 'finalizacao', tecnicaId: 'G03', posicao: 'Montada' };
  const registrado = E.normalizarTreino({ placar: { eu: [golpe, golpe], sofri: [golpe] } });
  const resumo = E.finalizacoes([tp, registrado]);
  assert.equal(resumo.eu.total, 3);
  assert.deepEqual(resumo.eu.golpes, [['G03', 2], ['', 1]]);
  assert.deepEqual(resumo.sofri.posicoes, [['Montada', 1]]);
  assert.equal(E.finalizacoes([tp]).sofri.total, 0);
  ok('finalizações por lado e posição incluem repetições e placares antigos');
  // Editar o placar: o treino continua sendo juntado pelo editadoEm.
  const antes = JSON.parse(JSON.stringify(E.obter()));
  agora += 60000;
  E.salvarTreino({ ...tp, placar: { ...tp.placar, eu: [...tp.placar.eu, { resultado: 'queda' }] } });
  const depois = JSON.parse(JSON.stringify(E.obter()));
  const m = E.mesclar({ ...depois, atualizadoEm: '2000-01-01T00:00:00.000Z' }, { ...antes, atualizadoEm: '2099-01-01T00:00:00.000Z' });
  assert.equal(m.treinos.find((x) => x.id === tp.id).placar.eu.length, 3);
  ok('placar editado vence ao juntar aparelhos (editadoEm), mesmo com o outro lado salvo por último');
  salvo = { treinos: [{ id: 'semPlacar', data: '2026-12-01', tipos: ['rola'] }] }; E.iniciar(arm);
  assert.equal('placar' in E.obter().treinos[0], false);
  ok('treino antigo continua sem placar');
}

console.log('Item 8: perfil e "Meu jogo"');
{
  salvo = { treinos: [] }; E.iniciar(arm);
  assert.deepEqual(E.obter().perfil, { faixa: '', estilo: '', guardas: [], editadoEm: null });
  ok('estado antigo ganha perfil vazio');
  assert.ok(E.guardasDaBase().includes('Guarda fechada') && E.guardasDaBase().includes('Meia guarda') && !E.guardasDaBase().some((g) => /por baixo|100 kg|Montada/.test(g)));
  ok(`guardas preferidas vêm da base (${E.guardasDaBase().length} posições de guarda)`);
  // Poucos dados: preliminar, vale o estilo declarado.
  E.definirPerfil({ faixa: 'azul', estilo: 'passador', guardas: ['Guarda fechada'] });
  for (let i = 0; i < 3; i++) E.salvarTreino({ data: somarO(hojeO(), -i), tipos: ['rola'], naoFuncionouIds: [], placar: { inicio: 'baixo', eu: [{ resultado: 'raspagem', tecnicaId: 'R01' }], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G05' }] } });
  let j = E.meuJogo();
  assert.deepEqual([j.n, j.preliminar, j.tipo, j.origem, j.calculado], [3, true, 'passador', 'declarado', 'guardeiro']);
  ok('com 3 rolas: preliminar e vale o estilo declarado (o placar já aponta guardeiro)');
  assert.ok(j.entram.some((c) => c.id === 'R16' && c.de === 'R01'));
  assert.ok(j.entram.every((c) => c.id !== 'R01'));
  assert.equal(j.entram.length <= 5, true);
  ok('"Entram no seu jogo": continuação do que deu certo (R01 → R16), sem repetir o que já deu certo');
  assert.deepEqual(j.complicam[0], { id: 'G05', vezes: 3, defesas: ['S17', 'S18'] });
  ok('"Complicam seu jogo": o que mais aparece em "Fizeram comigo", com a defesa ligada');
  // Muitos dados: o placar manda.
  for (let i = 3; i < 9; i++) E.salvarTreino({ data: somarO(hojeO(), -i), tipos: ['rola'], naoFuncionouIds: [], placar: { inicio: i % 3 ? 'baixo' : 'cima', eu: [{ resultado: 'raspagem' }], sofri: [] } });
  j = E.meuJogo();
  assert.deepEqual([j.n, j.preliminar, j.tipo, j.origem], [9, false, 'guardeiro', 'placar']);
  ok('com 9 rolas: deixa de ser preliminar e o placar decide (guardeiro)');
  assert.equal(E.classificarJogo({ inicio: { baixo: 2, cima: 2, pe: 1 }, eu: { raspagem: 1, passagem: 1, queda: 1 } }), 'misto');
  assert.equal(E.classificarJogo({ inicio: { baixo: 0, cima: 0, pe: 5 }, eu: { raspagem: 0, passagem: 0, queda: 2 } }), 'quedista');
  assert.equal(E.classificarJogo({ inicio: { baixo: 0, cima: 0, pe: 0 }, eu: { raspagem: 0, passagem: 0, queda: 0 } }), null);
  ok('sem maioria clara = misto; só em pé e derrubando = quedista; sem dados = sem leitura');
  // Perfil: vale o editado por último ao juntar aparelhos.
  const a = JSON.parse(JSON.stringify(E.obter()));
  const b = JSON.parse(JSON.stringify(E.obter()));
  b.perfil = { ...b.perfil, faixa: 'roxa', editadoEm: '2099-01-01T00:00:00.000Z' };
  a.atualizadoEm = '2099-06-01T00:00:00.000Z'; // o outro aparelho salvou depois, mas não mexeu no perfil
  assert.equal(E.mesclar(a, b).perfil.faixa, 'roxa');
  const semPerfil = { ...a }; delete semPerfil.perfil;
  assert.equal(E.mesclar(b, semPerfil).perfil.faixa, 'roxa');
  ok('perfil: vence o editado por último; app antigo sem perfil não apaga');
}

console.log('Item 10: revisão pela defesa');
{
  // Um golpe que ainda só tem guia: a expansão vai dando técnica de defesa aos outros.
  const guiaSo = base.guias.find((g) => g.defende?.length === 1 && base.tecnicas.find((t) => t.id === g.defende[0])?.objetivo_tipo === 'finalizar' && !E.defesasDe(g.defende[0]).length);
  const SEM = guiaSo.defende[0], GUIA = guiaSo.id;
  salvo = null; E.iniciar(arm);
  assert.deepEqual(E.defesasDe('G05'), ['S17', 'S18']);
  const tr10 = E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: [], placar: { inicio: 'baixo', eu: [], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G05' }, { resultado: 'finalizacao', tecnicaId: SEM }] } });
  assert.equal(E.progresso('G05').revisao ?? null, null);
  assert.equal(E.progresso('S17').revisao.proxima, somarO(hojeO(), 1));
  assert.equal(E.progresso('S18').revisao.proxima, somarO(hojeO(), 1));
  ok('"Me finalizaram" com Triângulo agenda a revisão das defesas (S17, S18), não do triângulo');
  assert.deepEqual(E.defesasDe(SEM), []);
  assert.deepEqual(E.obter().defesasFaltando, {});
  assert.deepEqual(guiasDefesa(SEM).map((g) => g.id), [GUIA]);
  ok(`sem técnica de defesa, mas com guia (${SEM}): não conta em defesasFaltando`);
  const finais = base.tecnicas.filter((t) => t.objetivo_tipo === 'finalizar');
  assert.deepEqual(finais.filter((t) => !E.defesasDe(t.id).length && !guiasDefesa(t.id).length).map((t) => t.id), []);
  ok(`toda finalização da base (${finais.length}) tem técnica ou guia de defesa`);
  // Sem nenhum dos dois, o contador continua valendo.
  const guiasAntes = base.guias;
  base.guias = guiasAntes.filter((g) => !g.defende?.includes(SEM));
  E.excluirTreino(tr10.id);
  const { id: _id, ...repetido } = tr10;
  Object.assign(tr10, E.salvarTreino(repetido));
  assert.deepEqual(E.obter().defesasFaltando, { [SEM]: 1 });
  ok('sem técnica nem guia: conta em defesasFaltando');
  E.salvarTreino({ ...tr10, duvidas: 'editei' });
  assert.deepEqual(E.obter().defesasFaltando, { [SEM]: 1 });
  E.salvarTreino({ ...tr10, placar: { ...tr10.placar, sofri: [...tr10.placar.sofri, { resultado: 'finalizacao', tecnicaId: SEM }] } });
  assert.deepEqual(E.obter().defesasFaltando, { [SEM]: 2 });
  base.guias = guiasAntes;
  ok('editar o treino não conta de novo; só a entrada nova soma');
  E.salvarTreino({ data: hojeO(), tipos: ['rola'], naoFuncionouIds: ['G08'], placar: { inicio: '', eu: [{ resultado: 'finalizacao', tecnicaId: 'G09' }], sofri: [] } });
  assert.ok(E.progresso('G08').revisao);
  assert.equal(E.progresso('G09').revisao ?? null, null);
  ok('"Não funcionou" continua revisando a própria técnica; "Eu consegui" não agenda nada');
  const a = JSON.parse(JSON.stringify(E.obter()));
  const b = { ...JSON.parse(JSON.stringify(E.obter())), defesasFaltando: { [SEM]: 1, G08: 4 }, atualizadoEm: '2099-01-01T00:00:00.000Z' };
  assert.deepEqual(E.mesclar(a, b).defesasFaltando, { [SEM]: 2, G08: 4 });
  ok('defesasFaltando: juntar aparelhos fica com o maior contador por técnica');
}

console.log('Quiz por vídeo');
{
  salvo = null; E.iniciar(arm);
  const t = base.porId.get('G05');
  const [a, b] = t.videos.map(v => v.youtube_id);
  const gerais = Array.from({ length: 5 }, () => ({ tipo: 'objetivo' }));
  const ficha = { ...t, perguntas: [
    { tipo: 'video', youtube_id: a }, { tipo: 'erro', youtube_id: b }, { tipo: 'video' }, ...gerais, { tipo: 'momento_video' },
  ] };
  const chave = i => `${t.id}#${i}`;
  const um = E.montarQuiz(ficha, { youtubeId: a });
  assert.equal(um[0].chave, chave(0));
  assert.ok(!um.some(p => p.youtube_id === b));
  E.registrarAnalise({ tecnicaId: t.id, acertos: 3, total: 5, modo: 'avulsa', perguntas: um.map(p => p.chave), erradas: [chave(0), chave(7)] });
  const dois = E.montarQuiz(ficha, { youtubeId: b });
  assert.equal(dois.length, 5);
  assert.deepEqual(dois.slice(0, 2).map(p => p.chave), [chave(7), chave(1)]);
  assert.ok(!dois.some(p => p.youtube_id === a));
  assert.deepEqual(E.erradasDaUltima(t.id), [chave(0), chave(7)]);
  E.registrarFalhaVideo(a, t.id, 101);
  assert.ok(E.montarQuiz(ficha).some(p => p.youtube_id === b));
  const pessoal = 'abcdefghijk';
  E.trocarVideo(t.id, pessoal);
  for (const opcoes of [{ youtubeId: a }, { youtubeId: b, semVideo: true }, { youtubeId: null }, { youtubeId: pessoal }, {}]) {
    assert.deepEqual(E.montarQuiz(ficha, opcoes).map(p => p.chave).sort(), [3, 4, 5, 6, 7].map(chave));
  }
  ok('troca do vídeo respeita erros, chaves, falhas e perguntas gerais sem vídeo ou com link pessoal');

  E.marcarTrecho({ youtubeId: a, tecnicaId: t.id, inicio_seg: 10 });
  const exclusiva = ficha.perguntas[1];
  assert.equal(E.trechoDaPergunta({}, ficha, b), null);
  assert.equal(E.trechoDaPergunta({}, ficha, null), null);
  assert.deepEqual(E.trechoDaPergunta(exclusiva, ficha), { youtube_id: b, inicio_seg: 0, fim_seg: null, tecnicaId: t.id });
  E.marcarTrecho({ youtubeId: b, tecnicaId: t.id, inicio_seg: 20, fim_seg: 50 });
  assert.equal(E.trechoDaPergunta({}, ficha, b).inicio_seg, 20);
  assert.equal(E.trechoDaPergunta(exclusiva, ficha).inicio_seg, 20);
  assert.deepEqual(E.trechoDaPergunta({ ...exclusiva, timestamp_seg: 30 }, ficha), { youtube_id: b, inicio_seg: 30, fim_seg: null, tecnicaId: t.id });
  ok('revisão respeita o vídeo ativo, a marcação daquele vídeo e o tempo da pergunta');
}

console.log('Item 12: vídeo que não toca');
{
  salvo = null; E.iniciar(arm);
  // A base pode não ter perguntas com trechos aprovados. Simule uma só do vídeo 2.
  const tG = structuredClone(base.tecnicas.find(t => t.videos.length === 2));
  const TV = tG.id;
  const [v1, v2] = tG.videos.map((v) => v.youtube_id);
  tG.perguntas = [
    ...Array.from({ length: 5 }, () => ({ tipo: 'objetivo' })),
    { tipo: 'video', youtube_id: v2, timestamp_seg: 0 },
  ];
  assert.equal(E.tecnicaSemVideo(tG), false);
  E.registrarFalhaVideo(v1, TV, 150);
  E.registrarFalhaVideo(v1, TV, 150);
  assert.deepEqual([E.obter().videosFalhos[v1].vezes, E.obter().videosFalhos[v1].tecnicaId, E.obter().videosFalhos[v1].codigo], [2, TV, 150]);
  assert.equal(E.videoFalhando(v1), true);
  assert.equal(E.tecnicaSemVideo(tG), false);
  ok('falha registrada com data, vezes e técnica; com o vídeo 2 tocando a técnica ainda tem vídeo');
  for (let n = 0; n < 20; n++) assert.ok(E.montarQuiz(tG).length === 5);
  assert.ok(E.montarQuiz(tG).some(p => p.youtube_id === v2));
  E.registrarFalhaVideo(v2, TV, 100);
  assert.equal(E.tecnicaSemVideo(tG), true);
  for (let n = 0; n < 40; n++) { const q = E.montarQuiz(tG); assert.equal(q.length, 5); assert.ok(q.every((p) => p.tipo !== 'video')); }
  ok('nenhum vídeo da técnica toca: a pergunta do tipo "video" não é sorteada (e ainda saem 5)');
  E.trocarVideo(TV, 'abcdefghijk');
  assert.equal(E.tecnicaSemVideo(tG), false);
  E.trocarVideo(TV, null);
  agora += 60000;
  E.registrarVideoTocou(v2);
  assert.deepEqual([E.videoFalhando(v2), E.tecnicaSemVideo(tG)], [false, false]);
  assert.ok(E.montarQuiz(tG).some(p => p.youtube_id === v2));
  ok('vídeo oficial que voltou a tocar traz a pergunta de volta');
  // Merge: por chave, maior contador e data mais recente.
  const a = JSON.parse(JSON.stringify(E.obter()));
  const b = JSON.parse(JSON.stringify(E.obter()));
  b.videosFalhos = { [v1]: { data: '2099-01-01T00:00:00.000Z', vezes: 1, tecnicaId: TV, codigo: 101 }, outro0000ab: { data: '2026-12-01T00:00:00.000Z', vezes: 3, tecnicaId: 'S01' } };
  const m = E.mesclar(a, { ...b, atualizadoEm: '2000-01-01T00:00:00.000Z' });
  assert.deepEqual([m.videosFalhos[v1].vezes, m.videosFalhos[v1].data, m.videosFalhos[v1].codigo], [2, '2099-01-01T00:00:00.000Z', 101]);
  assert.equal(m.videosFalhos.outro0000ab.vezes, 3);
  assert.ok(m.videosFalhos[v2].okEm);
  const semCampo = { ...a, atualizadoEm: '2099-12-01T00:00:00.000Z' }; delete semCampo.videosFalhos;
  assert.equal(E.mesclar(b, semCampo).videosFalhos.outro0000ab.vezes, 3);
  ok('videosFalhos: junta por vídeo (maior contador, data mais recente); app antigo sem o campo não apaga');
  assert.ok(JSON.parse(E.exportar()).estado.videosFalhos[v1]);
  salvo = { treinos: [] }; E.iniciar(arm);
  assert.deepEqual([E.obter().videosFalhos, E.obter().defesasFaltando], [{}, {}]);
  ok('vai no backup; estado antigo ganha os campos vazios');
}
// ---------- Onda 2b do conselho (itens 11, 13 e 15) ----------
console.log('Item 11: trechos marcados pelo dono');
{
  salvo = null; E.iniciar(arm);
  const tP = base.porId.get('P17');
  const yid = tP.videos[0].youtube_id;
  assert.equal(E.trechoDaTecnica(tP), null);
  const tr1 = E.marcarTrecho({ youtubeId: yid, tecnicaId: 'P17', inicio_seg: 42.7, fim_seg: 69.2, nota: ' joelho ' });
  assert.deepEqual([tr1.inicio_seg, tr1.fim_seg, tr1.nota], [42, 70, 'joelho']);
  assert.equal(E.trechoDaTecnica(tP).youtube_id, yid);
  agora += 60000;
  const tr2 = E.marcarTrecho({ youtubeId: yid, tecnicaId: 'P17', inicio_seg: 40, fim_seg: 70 });
  assert.equal(tr2.id, tr1.id);
  assert.equal(E.obter().trechos[yid].length, 1);
  ok('marcar de novo corrige o mesmo trecho (um por vídeo e técnica)');
  assert.throws(() => E.marcarTrecho({ youtubeId: yid, tecnicaId: 'P17', inicio_seg: 50, fim_seg: 20 }));
  ok('fim antes do começo é recusado');
  // Pergunta errada: timestamp_seg da pergunta vence; sem ele, usa o trecho marcado.
  assert.deepEqual(E.trechoDaPergunta({ timestamp_seg: 33 }, tP), { youtube_id: yid, inicio_seg: 33, fim_seg: null, tecnicaId: 'P17' });
  assert.equal(E.trechoDaPergunta({}, tP).inicio_seg, 40);
  assert.equal(E.trechoDaPergunta({}, base.porId.get('S01')), null);
  ok('"ver o trecho": timestamp_seg da pergunta ou o trecho marcado da técnica');
  // Merge: união por id dentro de cada vídeo; vence o editadoEm mais recente.
  const a = JSON.parse(JSON.stringify(E.obter()));
  const b = JSON.parse(JSON.stringify(E.obter()));
  b.trechos[yid] = [{ ...b.trechos[yid][0], inicio_seg: 10, editadoEm: '2099-01-01T00:00:00.000Z' }, { id: 'outro', inicio_seg: 5, fim_seg: 9, tecnicaId: 'L18', nota: '', editadoEm: '2026-12-01T00:00:00.000Z' }];
  b.trechos.videoNovo01 = [{ id: 'novo1', inicio_seg: 1, fim_seg: 2, tecnicaId: 'S01', nota: '', editadoEm: '2026-12-01T00:00:00.000Z' }];
  const m = E.mesclar({ ...a, atualizadoEm: '2099-12-01T00:00:00.000Z' }, { ...b, atualizadoEm: '2000-01-01T00:00:00.000Z' });
  assert.deepEqual(m.trechos[yid].map((x) => [x.id, x.inicio_seg]), [['outro', 5], [tr1.id, 10]]);
  assert.equal(m.trechos.videoNovo01.length, 1);
  assert.deepEqual(E.mesclar(m, m).trechos, m.trechos);
  ok('trechos: união por id em cada vídeo, vence o editado por último (mesmo do lado salvo antes)');
  const semCampo = { ...a, atualizadoEm: '2099-12-01T00:00:00.000Z' }; delete semCampo.trechos;
  assert.equal(E.mesclar(b, semCampo).trechos.videoNovo01.length, 1);
  ok('app antigo sem o campo não apaga os trechos');
  E.excluirTrecho(yid, tr1.id);
  assert.equal(E.trechoDaTecnica(tP), null);
  const m2 = E.mesclar(JSON.parse(JSON.stringify(E.obter())), { ...a, atualizadoEm: '2000-01-01T00:00:00.000Z' });
  assert.equal((m2.trechos[yid] ?? []).some((x) => x.id === tr1.id), false);
  ok('trecho apagado não volta pela sincronização');
  E.marcarTrecho({ youtubeId: yid, tecnicaId: 'P17', inicio_seg: 3 });
  const exp = JSON.parse(E.exportarTrechos());
  assert.equal(exp.tipo, 'trechos');
  assert.deepEqual(Object.keys(exp.trechos[0]).sort(), ['em', 'fim_seg', 'inicio_seg', 'marcado_por', 'tecnica_id', 'youtube_id']);
  assert.equal(exp.trechos[0].marcado_por, 'dono');
  ok('exporta os trechos em JSON para a base');
  salvo = { treinos: [], trechos: { x: [{ id: 'a', inicio_seg: 1 }, { sem: 'id' }], y: 'quebrado' } }; E.iniciar(arm);
  assert.deepEqual(Object.keys(E.obter().trechos), ['x']);
  assert.deepEqual(E.obter().novidadesVistas, {});
  ok('migrar: estado antigo ganha trechos e novidadesVistas vazios; item inválido é descartado');
  // remapear: técnica unida leva o trecho para o id atual
  salvo = { treinos: [], analises: [], trechos: { abcdefghijk: [{ id: 'r1', inicio_seg: 1, tecnicaId: 'F08', editadoEm: '2026-12-01' }] } }; E.iniciar(arm);
  E.aplicarRedirecionamentos({ F08: 'P01' });
  assert.equal(E.obter().trechos.abcdefghijk[0].tecnicaId, 'P01');
  E.aplicarRedirecionamentos(base.redirecionados ?? {});
  ok('remapear: trecho de técnica unida passa para o id atual');
}

console.log('Item 13: lutas na ficha');
{
  const { definirLutas, lutasDaTecnica } = await import('../public/js/nucleo/dados.js');
  const lutas = JSON.parse(readFileSync(new URL('../public/data/lutas.json', import.meta.url)));
  definirLutas(lutas);
  const lp = lutasDaTecnica(base.porId.get('P17'));
  assert.equal(lp.length, 1);
  assert.equal(lp[0].momento.tecnica_id, 'P17');
  assert.deepEqual(lutasDaTecnica(base.porId.get('S01')), []);
  definirLutas(undefined);
  assert.deepEqual(lutasDaTecnica(base.porId.get('P17')), []);
  ok('técnica com `lutas` acha o momento; sem lutas.json segue sem lutas');
  definirLutas(lutas);
}

console.log('Item 15: "Mudou no tatame"');
{
  salvo = null; E.iniciar(arm);
  agora = new DataReal(2026, 11, 16, 10).getTime(); // 16/12/2026
  const lista = [
    { data: '2026-12-20', tecnica_id: 'S02', tipo: 'ajuste', resumo: 'futuro' },
    { data: '2026-12-16', tecnica_id: 'FA13', tipo: 'nova', resumo: 'nova' },
    { data: '2026-12-16', tecnica_id: 'C07', tipo: 'uniao', resumo: 'união' },
    { data: '2026-12-16', tecnica_id: 'C07', tipo: 'ajuste', resumo: 'mesma chave' },
    { data: '2026-12-10', tecnica_id: 'S01', tipo: 'ajuste', resumo: 'mudou S01' },
    { data: '2026-10-01', tecnica_id: 'S04', tipo: 'ajuste', resumo: 'velha (76 dias)' },
    { data: '2026-12-01', tecnica_id: 'NAOEXISTE', tipo: 'ajuste', resumo: 'x' },
  ];
  base.novidades = lista;
  let n = E.novidadesParaHoje({ max: 10 });
  assert.deepEqual(n.map((x) => x.chave), ['FA13|2026-12-16', 'C07|2026-12-16', 'S01|2026-12-10']);
  ok('só os últimos 60 dias até hoje (nada do futuro), uma por chave, técnica existente');
  // S01 dominada: vem primeiro e continua dominada.
  for (const d of [0, 30]) {
    if (d) avancarDias(d);
    E.registrarAnalise({ tecnicaId: 'S01', acertos: 5, total: 5, modo: d ? 'revisoes' : 'avulsa' });
  }
  assert.equal(E.dominada('S01'), true);
  avancarDias(-19);
  n = E.novidadesParaHoje({ data: '2026-12-16' });
  assert.equal(n.length, 2);
  assert.equal(n[0].tecnica_id, 'S01');
  assert.equal(n[0].dominada, true);
  ok('prioridade para técnica já estudada; no máximo 2');
  const antes = JSON.stringify(E.progresso('S01'));
  E.marcarNovidadesVistas(n.map((x) => x.chave));
  assert.equal(JSON.stringify(E.progresso('S01')), antes);
  assert.equal(E.dominada('S01'), true);
  assert.equal(E.revisoesPendentes(somarT(hojeT(), 30)).includes('S01'), false);
  ok('técnica dominada que mudou continua dominada e nada é agendado');
  assert.deepEqual(E.novidadesParaHoje({ data: '2026-12-16', max: 10 }).map((x) => x.chave), ['C07|2026-12-16']);
  ok('"ok, visto" tira os itens do cartão');
  assert.equal(E.novidadesParaHoje({ data: '2027-03-01', max: 10 }).length, 0);
  ok('passados 60 dias, o cartão some');
  // merge por chave
  const a = JSON.parse(JSON.stringify(E.obter()));
  const b = { ...JSON.parse(JSON.stringify(E.obter())), novidadesVistas: { 'C07|2026-12-16': true } };
  const m = E.mesclar({ ...a, atualizadoEm: '2099-01-01T00:00:00.000Z' }, { ...b, atualizadoEm: '2000-01-01T00:00:00.000Z' });
  assert.deepEqual(Object.keys(m.novidadesVistas).sort(), ['C07|2026-12-16', 'FA13|2026-12-16', 'S01|2026-12-10'].sort());
  const semCampo = { ...a, atualizadoEm: '2099-12-01T00:00:00.000Z' }; delete semCampo.novidadesVistas;
  assert.equal(E.mesclar(b, semCampo).novidadesVistas['C07|2026-12-16'], true);
  ok('novidadesVistas: união por chave; app antigo sem o campo não apaga');
  base.novidades = [];
}

console.log('Item 17: posições ("Estou em…")');
{
  const D = await import('../public/js/nucleo/dados.js');
  const cat = JSON.parse(readFileSync(new URL('../public/data/posicoes.json', import.meta.url)));
  D.definirPosicoes(cat);
  // posicaoDoTexto
  assert.equal(D.posicaoDoTexto('Guarda fechada – por baixo').id, 'guarda-fechada-por-baixo');
  assert.equal(D.posicaoDoTexto('  guarda fechada — por baixo ').id, 'guarda-fechada-por-baixo');
  assert.equal(D.posicaoDoTexto('Lugar que não existe'), null);
  for (const t of base.tecnicas) {
    assert.ok(D.posicaoDoTexto(t.posicao_partida), `${t.id}: partida sem posição`);
    assert.ok(D.posicaoDoTexto(t.posicao_chegada), `${t.id}: chegada sem posição`);
  }
  ok('posicaoDoTexto acha a posição de todos os textos da base (ignora espaço, caixa e tipo de travessão)');
  // agrupamentos
  const g = D.tecnicasDaPosicao('guarda-fechada-por-baixo');
  assert.deepEqual(Object.keys(g), ['atacar', 'sair', 'passar', 'raspar', 'controlar', 'derrubar']);
  assert.ok(g.atacar.length > 0 && g.atacar.every((x) => x.objetivo_tipo === 'finalizar'));
  assert.ok(g.raspar.length > 0 && g.raspar.every((x) => x.objetivo_tipo === 'inverter'));
  assert.ok(g.atacar.some((x) => x.id === 'G05'));
  const cima = D.tecnicasDaPosicao('guarda-fechada-por-cima');
  assert.ok(cima.sair.every((x) => ['sair', 'proteger'].includes(x.objetivo_tipo)) && cima.passar.length > 0);
  assert.ok(D.tecnicasDaPosicao('em-pe').derrubar.length > 0);
  const todas = Object.values(g).flat();
  assert.ok(todas.every((x) => D.posicaoDoTexto(x.posicao_partida).id === 'guarda-fechada-por-baixo'));
  assert.equal(todas.length, base.tecnicas.filter((x) => D.posicaoDoTexto(x.posicao_partida).id === 'guarda-fechada-por-baixo').length);
  ok('tecnicasDaPosicao agrupa pelo objetivo_tipo (finalizar → atacar, sair/proteger → sair, inverter → raspar…) sem perder nenhuma');
  // defesas
  const dc = D.defesasContra('guarda-fechada-por-cima');
  assert.ok(dc.length > 0 && dc.every(({ ataque }) => D.posicaoDoTexto(ataque.posicao_partida).id === 'guarda-fechada-por-baixo'));
  const g02 = dc.find((x) => x.ataque.id === 'G02');
  assert.ok(g02 && g02.defesas.some((d) => d.id === 'S15'));
  assert.ok(dc.some((x) => x.defesas.length === 0), 'há lacunas (ataque sem defesa)');
  for (const { ataque, defesas } of dc) {
    const ligadas = (ataque.ligacoes ?? []).filter((l) => l.tipo === 'defesa').map((l) => l.id);
    assert.ok(defesas.every((d) => ligadas.includes(d.id)));
  }
  assert.deepEqual(D.defesasContra('em-pe-agarrado'), []);
  ok('defesasContra junta os ataques do lado par e as defesas pelas ligações "defesa" (lacuna = sem defesa)');
  // mapa
  const faixas = D.posicoesPorFaixa();
  assert.deepEqual(faixas.map((f) => f.id), ['em-pe', 'guarda', 'passagem', 'controle', 'costas']);
  const noMapa = faixas.flatMap((f) => f.posicoes);
  assert.ok(noMapa.every((x) => !x.especial));
  assert.ok(!noMapa.some((x) => ['exercicio-individual', 'finalizacao'].includes(x.id)));
  assert.equal(noMapa.length, cat.posicoes.filter((x) => !x.especial).length);
  ok('mapa em 5 faixas, na ordem da luta, sem as posições especiais');
  // sem catálogo
  D.definirPosicoes(null);
  assert.equal(D.posicaoDoTexto('Guarda fechada – por baixo'), null);
  assert.deepEqual(D.posicoesPorFaixa().flatMap((f) => f.posicoes), []);
  ok('sem posicoes.json o app segue sem mapa e sem erro');
  D.definirPosicoes(cat);
}

// ---------- Onda 3: backup que restaura (20), formato v2 e arquivo anual (21), registro de erros (23) ----------
// localStorage em memória (o registro de erros e as chaves locais usam o do navegador).
const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => memoria.set(k, String(v)),
  removeItem: (k) => memoria.delete(k),
};
const A = await import('../public/js/nucleo/armazenamento.js');
// Adaptador como o do app: estado numa chave, cópias e arquivo em chaves próprias (fora da sincronização).
const armCompleto = {
  carregar: () => salvo,
  salvar: (e) => { salvo = JSON.parse(JSON.stringify(e)); return true; },
  lerLocal: A.lerLocal, gravarLocal: A.gravarLocal, carregarArquivo: A.carregarArquivo, guardarArquivo: A.guardarArquivo,
};
const copia = (x) => JSON.parse(JSON.stringify(x));
const idsDe = (e) => [...e.analises, ...e.treinos, ...e.mobilidade.sessoes, ...e.cadeia.partidas].map((x) => x.id).sort();
const { deChave, somarDias: somarD, hoje: hojeD } = await import('../public/js/nucleo/datas.js');
const irPara = (ano, mes, dia) => { agora = new DataReal(ano, mes - 1, dia, 10).getTime(); };
/** Retrato do que as telas e as regras calculam a partir das análises (deve ser igual antes e depois de arquivar). */
function retrato(datas) {
  return JSON.stringify({
    seqDias: E.sequenciaDias(), semanas: E.semanasCumpridas(), seqSemanas: E.sequenciaSemanas(),
    aprovadas: E.posicoesAprovadas(),
    conquistas: E.definicoesConquistas().filter((c) => c.teste()).map((c) => c.id),
    series: E.seriesSemanais(12), seriesLongas: E.seriesSemanais(80),
    dias: datas.map((d) => [d, E.analisesFeitasNoDia(d), E.diaCumprido(d)]),
    semanasResumo: datas.filter((_, i) => i % 7 === 0).map((d) => E.resumoSemana(E.obter() && d)),
    erradas: base.tecnicas.map((t) => E.erradasDaUltima(t.id)),
  });
}

console.log('Backup (item 20): importar = voltar àquele ponto');
{
  memoria.clear(); salvo = null; irPara(2026, 12, 1); E.iniciar(armCompleto);
  const tr1 = E.salvarTreino({ data: '2026-12-01', tipos: ['aula'], naoFuncionouIds: [] });
  E.registrarAnalise({ tecnicaId: 'S01', acertos: 5, total: 5, modo: 'avulsa' });
  E.registrarAnalise({ tecnicaId: 'S02', acertos: 3, total: 5, modo: 'avulsa' });
  E.registrarMobilidade({ dificuldade: 'ok', minutos: 15, feitos: 9, total: 9 });
  E.definirPlano('2026-12-01', { tecnicaId: 'G05' });
  E.registrarCadeia({ inicio: 'S01', elos: [{ de: 'S01', certa: 'S02', escolhida: 'S02', acertou: true }] });
  const antes = copia(E.obter());
  const backup = E.exportar();

  // ida e volta
  E.importar(backup);
  const depois = copia(E.obter());
  for (const k of ['treinos', 'analises', 'progresso', 'planos', 'mobilidade', 'sequencia', 'cadeia', 'conquistas', 'config', 'pesos', 'perfil']) assert.deepEqual(depois[k], antes[k], k);
  assert.ok(depois.importadoEm);
  ok('exportar → importar → igual (treinos, análises, progresso, planos, mobilidade, sequência, cadeia, conquistas)');

  // Depois do backup: um treino novo, uma análise nova e um treino do backup apagado.
  avancarDias(1);
  const trNovo = E.salvarTreino({ data: hojeD(), tipos: ['rola'], naoFuncionouIds: [] });
  E.registrarAnalise({ tecnicaId: 'G05', acertos: 5, total: 5, modo: 'avulsa' });
  E.excluirTreino(tr1.id);
  const nuvem = copia(E.obter());           // a nuvem já tem tudo isso
  const outroAparelho = copia(E.obter());   // e o computador também
  avancarDias(1);
  E.importar(backup);
  const imp = copia(E.obter());
  assert.deepEqual(idsDe(imp), idsDe(antes));
  assert.deepEqual(imp.progresso, antes.progresso);
  ok('importar substitui o estado deste aparelho exatamente pelo do backup');
  // Enviar para a nuvem (a transação grava mesclar(local, nuvem)): a nuvem passa a ser o backup.
  const nuvemDepois = E.mesclar(imp, nuvem);
  assert.deepEqual(idsDe(nuvemDepois), idsDe(antes));
  assert.deepEqual(nuvemDepois.progresso, antes.progresso);
  assert.ok(!nuvemDepois.treinos.some((t) => t.id === trNovo.id) && !nuvemDepois.progresso.G05);
  ok('com login, a nuvem é sobrescrita (não mesclada): o que foi registrado depois do backup não volta');
  assert.ok(nuvemDepois.treinos.some((t) => t.id === tr1.id));
  ok('o treino apagado depois do backup volta, porque faz parte do ponto restaurado');
  // O outro aparelho recebe a nuvem: também volta ao ponto, e não devolve nada à nuvem.
  const noComputador = E.mesclar(outroAparelho, nuvemDepois);
  assert.deepEqual(idsDe(noComputador), idsDe(antes));
  assert.equal(noComputador.importadoEm, imp.importadoEm);
  assert.deepEqual(idsDe(E.mesclar(nuvemDepois, noComputador)), idsDe(antes));
  ok('outro aparelho conectado também volta ao ponto do backup e não traz de volta o que saiu');
  // Depois de importar, apagar algo continua valendo em todos os aparelhos.
  E.receberDeFora(nuvemDepois);
  E.excluirTreino(tr1.id);
  const apagado = copia(E.obter());
  assert.ok(!E.mesclar(apagado, noComputador).treinos.some((t) => t.id === tr1.id));
  assert.ok(!E.mesclar(noComputador, apagado).treinos.some((t) => t.id === tr1.id));
  ok('o que é apagado depois da importação continua apagado ao juntar com outro aparelho');
  // Aparelho que nunca sincronizou, com registros próprios: no 1º login nada dele se perde.
  const novoCelular = { ...copia(apagado), importadoEm: undefined, analises: [{ id: 'cel-1', data: '2026-12-03', ts: Date.now(), tecnicaId: 'D05', acertos: 5, total: 5, aprovada: true }], treinos: [], mobilidade: { nivel: 1, sessoes: [] }, cadeia: { partidas: [] }, excluidos: {}, atualizadoEm: '2000-01-01T00:00:00.000Z' };
  delete novoCelular.importadoEm;
  const junto1 = E.mesclar(novoCelular, apagado);
  assert.ok(junto1.analises.some((a) => a.id === 'cel-1') && junto1.treinos.length === apagado.treinos.length);
  ok('aparelho que nunca sincronizou e tem registros próprios ainda é juntado (nada dele se perde)');
}

console.log('Backup: desfazer importação, arquivos ruins e formatos');
{
  memoria.clear(); salvo = null; irPara(2026, 12, 1); E.iniciar(armCompleto);
  E.registrarAnalise({ tecnicaId: 'S01', acertos: 5, total: 5, modo: 'avulsa' });
  const backup = E.exportar();
  avancarDias(1);
  E.registrarAnalise({ tecnicaId: 'S04', acertos: 5, total: 5, modo: 'avulsa' });
  E.salvarTreino({ data: hojeD(), tipos: ['aula'], naoFuncionouIds: [] });
  const antesImportar = copia(E.obter());
  assert.equal(E.importacaoDesfazivel(), null);
  E.importar(backup);
  assert.ok(E.importacaoDesfazivel());
  assert.ok(!memoria.get('tatame.progresso.v1'));
  ok('antes de importar, a cópia do progresso atual fica numa chave própria (fora do que sincroniza)');
  const nuvemImportada = copia(E.obter());
  avancarDias(1);
  E.desfazerImportacao();
  const desfeito = copia(E.obter());
  assert.deepEqual(idsDe(desfeito), idsDe(antesImportar));
  assert.deepEqual(desfeito.progresso, antesImportar.progresso);
  assert.deepEqual(idsDe(E.mesclar(desfeito, nuvemImportada)), idsDe(antesImportar));
  assert.deepEqual(idsDe(E.mesclar(nuvemImportada, desfeito)), idsDe(antesImportar));
  assert.equal(E.importacaoDesfazivel(), null);
  ok('"Desfazer importação" volta à cópia e também sobrescreve a nuvem; depois some');
  E.importar(backup);
  avancarDias(8);
  assert.equal(E.importacaoDesfazivel(), null);
  assert.equal(A.lerLocal(E.CHAVE_ANTES_IMPORTAR), null);
  assert.throws(() => E.desfazerImportacao(), /7 dias/);
  ok('o botão "Desfazer" vale por 7 dias; depois a cópia é apagada');

  const atual = JSON.stringify(E.obter());
  for (const ruim of ['isto não é json', '{"app":"outro","estado":{"treinos":[],"analises":[]}}', '{"x":1}', '{"estado":{"treinos":{}}}']) {
    assert.throws(() => E.importar(ruim), /não parece um backup/);
  }
  assert.throws(() => E.importar(JSON.stringify({ app: 'tatame', estado: { ...E.obter(), versao: E.VERSAO_ESTADO + 1 } })), /versão mais nova/);
  assert.equal(JSON.stringify(E.obter()), atual);
  assert.equal(A.lerLocal(E.CHAVE_ANTES_IMPORTAR), null);
  ok('arquivo que não é do Tatame (ou de versão mais nova) é recusado sem mexer em nada');

  // Sem espaço para a cópia: não importa.
  const gravar = armCompleto.gravarLocal;
  armCompleto.gravarLocal = () => false;
  assert.throws(() => E.importar(backup), /espaço/);
  armCompleto.gravarLocal = gravar;
  assert.equal(JSON.stringify(E.obter()), atual);
  ok('sem espaço para guardar a cópia, a importação é cancelada sem mudar nada');

  const v1 = readFileSync(new URL('./fixtures/estado-v1-exemplo.json', import.meta.url), 'utf8');
  E.importar(v1);
  assert.equal(E.obter().versao, 2);
  assert.deepEqual(idsDe(E.obter()), idsDe(JSON.parse(v1).estado));
  ok('backup do formato v1 é importado e migrado para v2 sem perder registros');
}

console.log('Formato v2: migração v1 → v2 (item 21)');
{
  memoria.clear(); irPara(2026, 12, 16);
  const v1 = JSON.parse(readFileSync(new URL('./fixtures/estado-v1-exemplo.json', import.meta.url), 'utf8')).estado;
  salvo = copia(v1);
  E.iniciar(armCompleto);
  const e = E.obter();
  assert.equal(e.versao, 2);
  assert.deepEqual(e.analisesArquivadas, { anos: {}, tecnicas: {} });
  assert.deepEqual(idsDe(e), idsDe(v1));
  assert.deepEqual(e.progresso, v1.progresso);
  assert.deepEqual(e.planos, v1.planos);
  assert.deepEqual(e.excluidos, v1.excluidos);
  ok('estado v1 vira v2 sem perder análises, treinos, mobilidade, cadeia, progresso, planos e apagados');
  const copiaV1 = A.lerLocal('tatame.progresso.backup.v1');
  assert.deepEqual(copiaV1.estado, v1);
  E.iniciar(armCompleto);
  assert.deepEqual(A.lerLocal('tatame.progresso.backup.v1').em, copiaV1.em);
  ok('antes de migrar, uma cópia do v1 fica guardada neste aparelho (e não é trocada ao abrir de novo)');
  assert.deepEqual(E.mesclar(v1, e).analisesArquivadas, { anos: {}, tecnicas: {} });
  assert.equal(E.mesclar(v1, e).versao, 2);
  assert.equal(E.mesclar(e, E.mesclar(v1, e)).analises.length, v1.analises.length);
  ok('mesclar v1 com v2 dá v2, sem duplicar nada');

  // O app antigo (v1, congelado em tools/fixtures/estado-v1.js.txt) não reescreve um estado v2.
  const { writeFileSync, mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const pasta = mkdtempSync(join(tmpdir(), 'tatame-v1-'));
  const raiz = new URL('../public/js/nucleo/', import.meta.url).href;
  const codigo = readFileSync(new URL('./fixtures/estado-v1.js.txt', import.meta.url), 'utf8')
    .replace(/from '\.\/(dados|datas)\.js'/g, (_, m) => `from '${raiz}${m}.js'`);
  writeFileSync(join(pasta, 'estado-v1.mjs'), codigo);
  const V1 = await import(pathToFileURL(join(pasta, 'estado-v1.mjs')).href);
  assert.equal(V1.VERSAO_ESTADO, 1);
  let salvoV1 = copia(v1);
  V1.iniciar({ carregar: () => salvoV1, salvar: (x) => { salvoV1 = copia(x); return true; }, salvarLocal: (x) => { salvoV1 = copia(x); return true; } });
  assert.throws(() => V1.mesclar(V1.obter(), copia(e)), (x) => x.code === 'versao-nova');
  assert.throws(() => V1.mesclar(copia(e), V1.obter()), (x) => x.code === 'versao-nova');
  assert.equal(V1.receberDeFora(copia(e)), false);
  assert.equal(V1.obter().versao, 1);
  ok('o app antigo (v1) recusa mesclar com v2 nos dois sentidos: não grava na nuvem nem troca o estado dele');
}

console.log('Arquivo anual: 5 anos simulados (item 21)');
{
  // Uso diário pesado: 3 a 7 análises em 80% dos dias, treino em 45%, mobilidade 1x por semana.
  let semente = 11;
  const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const tecs = base.tecnicas.map((x) => x.id);
  const novoIdT = (ts) => Math.floor(rnd() * 36 ** 8).toString(36).padStart(8, '0') + ts.toString(36);
  const estado5 = { versao: 1, analises: [], treinos: [], planos: {}, progresso: {}, mobilidade: { nivel: 2, sessoes: [] }, excluidos: {}, conquistas: {} };
  const datas = [];
  for (let d = '2022-05-02'; d <= '2027-05-09'; d = somarD(d, 1)) {
    datas.push(d);
    const meio = deChave(d).getTime();
    if (rnd() < 0.8) {
      const meta = [3, 5, 7][Math.floor(rnd() * 3)];
      const n = rnd() < 0.85 ? meta : meta - 1;
      estado5.planos[d] = { metaAnalises: meta, metaCumprida: n >= meta };
      for (let i = 0; i < n; i++) {
        const t = tecs[Math.floor(rnd() * tecs.length)];
        const acertos = 2 + Math.floor(rnd() * 4);
        const perguntas = [0, 1, 2, 3, 4].map((j) => `${t}#${(j + i) % 8}`);
        estado5.analises.push({ id: novoIdT(meio + i), data: d, ts: meio + i * 60000, tecnicaId: t, acertos, total: 5, aprovada: acertos >= 4, modo: 'avulsa', revisao: false, perguntas, erradas: perguntas.slice(0, 5 - acertos) });
        const p = estado5.progresso[t] ?? { tentativas: 0, aprovacoes: 0, acertos: 0, perguntas: 0, revisao: null, dominada: false };
        p.tentativas++; p.acertos += acertos; p.perguntas += 5; p.ultima = d; if (acertos >= 4) p.aprovacoes++;
        estado5.progresso[t] = p;
      }
    }
    if (rnd() < 0.45) estado5.treinos.push({ id: novoIdT(meio), data: d, tipos: ['aula'], tecnicaIds: [tecs[Math.floor(rnd() * tecs.length)]], duracaoMin: '90', naoFuncionouIds: [], funcionouRola: '', criadoEm: new Date(meio).toISOString(), editadoEm: new Date(meio).toISOString() });
    if (rnd() < 0.15) estado5.mobilidade.sessoes.push({ id: novoIdT(meio + 7), data: d, nivel: 2, dificuldade: 'ok', minutos: 15, feitos: 9, total: 9 });
  }
  memoria.clear(); irPara(2027, 5, 10);
  salvo = copia(estado5);
  E.iniciar(armCompleto);
  const semArquivo = E.medirTamanho();
  console.log(`    5 anos sem arquivo: ${estado5.analises.length} análises, ${semArquivo.kb} KB (${Math.round(semArquivo.fracao * 100)}% do limite)`);
  assert.ok(semArquivo.aviso, 'sem o arquivo anual, 5 anos passam de 70% do limite');
  const antes = retrato(datas);
  const anos = E.fecharAnosEncerrados();
  assert.deepEqual(anos, ['2022', '2023', '2024', '2025', '2026']);
  const comArquivo = E.medirTamanho();
  console.log(`    5 anos com arquivo anual: ${E.obter().analises.length} análises abertas + resumo de ${anos.length} anos, ${comArquivo.kb} KB (${Math.round(comArquivo.fracao * 100)}%)`);
  const partes = Object.entries(E.obter()).map(([k, v]) => [k, Math.round(JSON.stringify(v ?? null).length / 1000)]).filter(([, n]) => n >= 10).sort((x, y) => y[1] - x[1]);
  console.log(`      maiores partes: ${partes.map(([k, n]) => `${k} ${n} KB`).join(', ')}`);
  // Uso pesado de propósito (3 a 7 análises em 80% dos dias, treino em 45%): precisa ficar abaixo do aviso (70%).
  // Mede o que viaja de verdade (ADR 013). Metade do limite deixa folga para textos livres, que compactam menos.
  const { empacotar, desempacotar } = await import('../public/js/nucleo/pacote.js');
  const texto = await empacotar(E.obter()), naNuvem = E.medirTamanho(E.obter(), texto);
  assert.ok(!naNuvem.aviso && naNuvem.bytes < E.LIMITE_NUVEM / 2, `5 anos precisam ficar abaixo de metade do limite (deu ${naNuvem.kb} KB)`);
  assert.deepEqual(await desempacotar(texto), E.obter());
  ok(`medidor: ${semArquivo.kb} KB sem o arquivo anual → ${comArquivo.kb} KB com ele → ${naNuvem.kb} KB na nuvem`);
  assert.equal(retrato(datas), antes);
  ok('depois de arquivar, sequência de dias, semanas, conquistas, gráficos, meta de cada dia e revisões calculam o mesmo');
  const arq = A.carregarArquivo();
  const arquivadas = Object.values(arq).flat();
  assert.equal(arquivadas.length + E.obter().analises.length, estado5.analises.length);
  assert.deepEqual([...arquivadas, ...E.obter().analises].map((a) => a.id).sort(), estado5.analises.map((a) => a.id).sort());
  assert.ok(E.obter().analises.every((a) => a.data >= '2027-01-01'));
  assert.deepEqual(Object.keys(A.lerLocal(A.CHAVE_ARQUIVO_PENDENTE)).sort(), anos);
  ok('nenhuma análise se perde: o detalhe dos anos fechados está no arquivo deste aparelho, marcado para ir à nuvem');
  assert.deepEqual(E.fecharAnosEncerrados(), []);
  ok('fechar de novo não muda nada');
  const backup = JSON.parse(E.exportar());
  assert.equal(Object.values(backup.arquivo).flat().length, arquivadas.length);
  ok('o backup exportado leva o resumo e o detalhe de todos os anos');

  // Aparelho atrasado (ainda com as análises de 2026 na lista) não duplica nem traz de volta.
  const v2 = copia(E.obter());
  const atrasado = { ...copia(estado5), versao: 2, atualizadoEm: '2099-01-01T00:00:00.000Z' };
  const extra = { id: 'zzzzzzzzextra', data: '2026-11-30', ts: deChave('2026-11-30').getTime() + 999, tecnicaId: 'S01', acertos: 5, total: 5, aprovada: true };
  atrasado.analises.push(extra);
  const junto = E.mesclar(v2, atrasado);
  assert.deepEqual(junto.analises.map((a) => a.id), [extra.id, ...v2.analises.map((a) => a.id)].sort((x, y) => (junto.analises.find((a) => a.id === x).ts - junto.analises.find((a) => a.id === y).ts)));
  assert.deepEqual(junto.analisesArquivadas, v2.analisesArquivadas);
  ok('aparelho atrasado: análises já arquivadas não voltam para a lista nem contam duas vezes');
  E.receberDeFora(atrasado);
  assert.deepEqual(E.fecharAnosEncerrados(), ['2026']);
  assert.equal(E.obter().analisesArquivadas.anos['2026'].total, v2.analisesArquivadas.anos['2026'].total + 1);
  assert.ok(A.carregarArquivo()['2026'].some((a) => a.id === extra.id));
  ok('a análise nova de um ano já fechado, vinda do aparelho atrasado, entra no resumo e no arquivo');

  // Ids unidos na base também valem dentro do resumo.
  const r = E.obter().analisesArquivadas.anos['2025'];
  const [antigo, novo] = Object.entries(base.redirecionados ?? {})[0] ?? [];
  if (antigo) {
    const e2 = copia(E.obter());
    e2.analisesArquivadas.anos['2025'].tecnicas[antigo] = [2, 1];
    e2.analisesArquivadas.anos['2025'].dias['2025-01-01'] = [antigo, 5, 5];
    e2.analisesArquivadas.tecnicas[antigo] = { ts: 9e15, erradas: ['x#1'], vistas: ['x#1'] };
    salvo = e2; E.iniciar(armCompleto); E.aplicarRedirecionamentos(base.redirecionados);
    const r2 = E.obter().analisesArquivadas.anos['2025'];
    assert.equal(r2.tecnicas[antigo], undefined);
    assert.equal(r2.tecnicas[novo][0], (r.tecnicas[novo]?.[0] ?? 0) + 2);
    assert.deepEqual(r2.dias['2025-01-01'][0], novo);
    assert.equal(E.obter().analisesArquivadas.tecnicas[antigo], undefined);
    assert.deepEqual(E.erradasDaUltima(novo), E.obter().analises.some((a) => a.tecnicaId === novo) ? E.erradasDaUltima(novo) : ['x#1']);
    ok(`técnica unida (${antigo} → ${novo}) também é redirecionada no resumo dos anos arquivados`);
  }
}

console.log('Registro de erros (item 23)');
{
  memoria.clear();
  for (let i = 0; i < 35; i++) A.registrarErro(new Error(`falha ${i}`), 'teste');
  const l = A.errosRegistrados();
  assert.equal(l.length, A.MAX_ERROS);
  assert.equal(l[0].msg, 'falha 5');
  assert.equal(l.at(-1).msg, 'falha 34');
  assert.ok(l.at(-1).pilha && l.at(-1).em && l.at(-1).onde === 'teste');
  ok('guarda só os últimos 30 erros, com mensagem, onde e pilha');
  A.registrarErro(new Error('repetido'), 'sync'); A.registrarErro(new Error('repetido'), 'sync'); A.registrarErro(new Error('repetido'), 'sync');
  assert.equal(A.errosRegistrados().filter((x) => x.msg === 'repetido').length, 1);
  assert.equal(A.errosRegistrados().at(-1).vezes, 3);
  ok('o mesmo erro em seguida vira um item com contador');
  A.registrarErro('texto solto'); A.registrarErro(undefined); A.registrarErro({ message: 'objeto' }, 'x');
  assert.deepEqual(A.errosRegistrados().slice(-3).map((x) => x.msg), ['texto solto', 'erro sem mensagem', 'objeto']);
  assert.ok(![...memoria.keys()].some((k) => k.startsWith('tatame.progresso')));
  ok('aceita qualquer coisa lançada, e fica só numa chave própria (nada do progresso)');
  const cheio = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  A.registrarErro(new Error('sem espaço'));
  globalThis.localStorage.setItem = cheio;
  ok('sem espaço, registrar erro não vira outro erro');
  A.limparErros();
  assert.deepEqual(A.errosRegistrados(), []);
}

console.log('Mapa de conhecimento');
{
  salvo = null;
  E.iniciar(arm);
  const data = '2026-12-18';
  const ficha = (dia = data) => E.mapaConhecimento(dia).find((x) => x.tecnica.id === 'G03');
  const e = E.obter();
  assert.equal(new Set(E.mapaConhecimento(data).map((x) => x.tecnica.id)).size, base.tecnicas.length);
  assert.equal(ficha().nota, null);
  e.progresso.G03 = { perguntas: 5, acertos: 4, ultima: data, revisao: { etapa: 1, proxima: '2026-12-19' } };
  assert.equal(ficha().nota, 59);
  assert.equal(ficha().revisar, false);
  assert.equal(ficha('2026-12-19').revisar, true);
  assert.equal(ficha('2027-01-31').nota, 47);
  e.progresso.G03.revisao.etapa = 2;
  assert.equal(ficha().confirmada, false);
  assert.equal(ficha().faixa, 'curso');
  e.progresso.G03 = { perguntas: 20, acertos: 20, ultima: data, dominada: true };
  assert.equal(ficha().nota, 100);
  assert.equal(ficha().faixa, 'forte');
  const golpe = { tecnicaId: 'G03', resultado: 'finalizacao' };
  e.treinos.push({ data, placar: { sofri: [golpe] } });
  assert.equal(ficha().treinos, 0);
  e.treinos.push({ data, placar: { eu: [golpe, golpe] }, plano: { tecnicaId: 'G03', testou: 'quase' } });
  assert.equal(ficha().treinos, 1);
  assert.equal(ficha().nota, 93);
  e.treinos.push({ data, naoFuncionouIds: ['G03'] });
  assert.equal(ficha().nota, 89);
  assert.equal(E.dominada('G03'), true);
  ok('cobre a base e pondera quiz, revisões, tempo e prática sem duplicar treinos nem mudar o exame');
}

console.log('Orientação privada após o rola');
{
  const { orientar } = await import('../public/js/regras/evolucao.js');
  const lutas = JSON.parse(readFileSync(new URL('../public/data/lutas.json', import.meta.url)));
  const data = '2026-12-18';
  const golpe = tecnicaId => ({ resultado: 'finalizacao', tecnicaId });
  const treino = (dia, ...ids) => ({ data: dia, placar: { sofri: ids.map(golpe) } });
  const dados = { data, lutas, tecnicas: base.tecnicas, treinos: [
    treino('2026-12-17', 'G06', 'G06', 'inexistente'), treino(data, 'G05'),
    treino('2026-11-18', 'G05', 'G05'), treino('2026-12-19', 'G05', 'G05'),
    { data, placar: { eu: [golpe('G05'), golpe('G05')], sofri: [{ resultado: 'passagem', tecnicaId: 'G05' }] } },
  ] };
  const antes = JSON.stringify(dados);
  const plano = orientar(dados);
  assert.equal(plano.jogo.ataqueId, 'G06');
  assert.equal(plano.jogo.vezes, 2);
  assert.equal(plano.jogo.defesaId, 'S25');
  assert.equal(plano.luta.tecnicaId, 'G06');
  assert.equal(orientar({ ...dados, lutas: [] }).luta, null);
  assert.equal(orientar({ ...dados, lutas: lutas.map(l => ({ ...l, status: 'rascunho' })) }).luta, null);
  assert.deepEqual(plano.tarefas.map(t => t.agente), ['analista-jogo', 'analista-lutas', 'designer-gamificacao']);
  assert.equal(JSON.stringify(dados), antes);
  assert.deepEqual(orientar(dados), plano);
  ok('três especialistas locais usam só finalizações sofridas nos últimos 30 dias e lances publicados');

  const pratica = { data, plano: { tecnicaId: 'S25', testou: 'quase' } };
  const completo = { ...dados, treinos: [...dados.treinos, pratica],
    analises: [{ data, tecnicaId: 'S25', aprovada: true }] };
  assert.equal(orientar(completo).missao.concluida, true);
  assert.equal(orientar({ ...completo, analises: [] }).missao.concluida, false);
  assert.equal(orientar({ ...completo, treinos: dados.treinos }).missao.concluida, false);
  assert.equal(orientar({ ...completo, data: '2026-12-23', progresso: { S25: { revisao: { proxima: '2026-12-21' } } } }).missao.quiz, false);
  const novamente = { ...completo, treinos: [...completo.treinos, treino(data, 'G06')] };
  assert.deepEqual(orientar(novamente).missao, { quiz: false, pratica: false, concluida: false });
  const duasDefesas = { ...dados, treinos: [treino('2026-12-17', 'G05')],
    analises: [{ data, tecnicaId: 'S17', aprovada: true }],
    progresso: { S17: { acertos: 5, perguntas: 5 }, S18: { revisao: { proxima: data } } } };
  assert.equal(orientar(duasDefesas).jogo.defesaId, 'S17');
  assert.equal(orientar({ ...dados, treinos: [] }).jogo, null);
  const semDefesa = base.tecnicas.find((t) => t.objetivo_tipo === 'finalizar' && !E.defesasDe(t.id).length).id; // a expansão vai reduzindo essa lista
  assert.equal(orientar({ ...dados, treinos: [treino(data, semDefesa)] }).missao, null);
  ok('missão exige quiz e prática após o golpe, reabre para revisão e respeita ausência de defesa');
}

console.log('\nTodos os testes passaram.');
