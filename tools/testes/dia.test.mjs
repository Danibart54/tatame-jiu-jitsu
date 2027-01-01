import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, tecnica, serveNoFoco } from '../../public/js/nucleo/dados.js';
import * as E from '../../public/js/nucleo/estado.js';
import { acompanharVirada, somarDias } from '../../public/js/nucleo/datas.js';
import { selecaoDoDia, filaPreAula } from '../../public/js/regras/dia.js';

Object.assign(base, JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url))));
base.porId = new Map(base.tecnicas.map(t => [t.id, t]));
const iniciar = () => E.iniciar({carregar: () => null, salvar() {}});
const dia = '2026-12-31', amanha = somarDias(dia, 1);

test('pré-aula e sugestões estáveis durante o dia e renovados na virada em cada foco', () => {
  iniciar();
  for (const foco of ['gi','nogi','todas']) {
    E.obter().config.foco = foco;
    let anterior;
    for (let n = 0; n < 366; n++) {
      const data = somarDias(dia,n);
      const atual = selecaoDoDia(null,data);
      assert.equal(atual.fila[0], atual.destaque.id);
      assert.equal(atual.sugestoes.length, 4);
      assert.ok(atual.fila.slice(0,7).every(id => serveNoFoco(tecnica(id),foco)));
      if (anterior) assert.ok(atual.fila.slice(0,7).every(id => !anterior.includes(id)));
      anterior = atual.fila.slice(0,7);
    }
    for (const n of [3,5,7]) {
      const fila = filaPreAula(null,n,dia);
      assert.equal(new Set(fila).size,n);
      assert.deepEqual(filaPreAula(null,n,dia),fila);
    }
  }
});

test('mantém plano manual, revisões e trilha, retirando posições já analisadas', () => {
  iniciar();
  const e = E.obter();
  // A posição manual deve ser distinta da que será marcada como já analisada.
  const [trilha, pendente] = filaPreAula(null,7,dia).filter(id=>id!=='M01').slice(-2);
  e.progresso[pendente] = {revisao:{proxima:dia,etapa:1}};
  e.trilhaAtual = {id:'exemplo',indice:0};
  base.trilhaPorId.set('exemplo',{ids:[trilha], nome:'Teste'});
  assert.deepEqual(filaPreAula(null,3,dia).slice(1),[trilha,pendente]);
  e.analises.push({tecnicaId:pendente,data:dia});
  assert.ok(!selecaoDoDia(null,dia).fila.includes(pendente));
  assert.ok(!filaPreAula(pendente,3,dia).includes(pendente));
  assert.ok(selecaoDoDia(null,amanha).fila.includes(pendente));
  for (const data of [dia,amanha]) {
    assert.equal(selecaoDoDia('M01',data).destaque.id,'M01');
    assert.equal(filaPreAula('M01',3,data)[0],'M01');
  }
  assert.notDeepEqual(filaPreAula('M01',3,dia),filaPreAula('M01',3,amanha));
});

test('pré-aula alterna perguntas de uma mesma posição e mantém erros prioritários', () => {
  iniciar();
  const t = base.tecnicas.find(t => t.perguntas.length > 6);
  const perguntas = diaPreAula => E.montarQuiz(t,{diaPreAula,semVideo:true}).map(p => p.chave);
  const primeira = perguntas(dia);
  assert.deepEqual(perguntas(dia), primeira);
  assert.notDeepEqual(perguntas(amanha), primeira);
  E.obter().analises.push({tecnicaId:t.id, data:dia, erradas:[primeira[3]]});
  assert.equal(perguntas(amanha)[0],primeira[3]);
});

test('vira uma vez à meia-noite local e recupera a data ao retomar a aba', t => {
  const eventos = new EventTarget();
  globalThis.document = globalThis.window = eventos;
  t.after(() => { delete globalThis.document; delete globalThis.window; });
  const inicio = new Date(2026, 11, 31, 23, 59, 59, 999);
  t.mock.timers.enable({apis:['Date','setTimeout'], now:inicio.getTime()});
  let trocas = 0;
  acompanharVirada(() => trocas++);
  assert.equal(trocas,0);
  t.mock.timers.tick(1);
  assert.equal(trocas,1);
  eventos.dispatchEvent(new Event('focus'));
  assert.equal(trocas,1);
  t.mock.timers.setTime(new Date(2027, 0, 4, 11).getTime());
  eventos.dispatchEvent(new Event('visibilitychange'));
  eventos.dispatchEvent(new Event('pageshow'));
  assert.equal(trocas,2);
  t.mock.timers.tick(13 * 3600000);
  assert.equal(trocas,3);
});

test('a mesma conta reproduz a fila e contas diferentes têm rodízios pessoais', () => {
  iniciar();
  const antes = base.tecnicas.map(t => t.id);
  const a = selecaoDoDia(null,dia,'conta-ana');
  const b = selecaoDoDia(null,dia,'conta-bruno');
  assert.notEqual(a.destaque.id,b.destaque.id);
  assert.notDeepEqual(a.sugestoes,b.sugestoes);
  assert.deepEqual(selecaoDoDia(null,dia,'conta-ana'),a);
  assert.equal(selecaoDoDia('M01',dia,'conta-ana').destaque.id,'M01');
  assert.equal(selecaoDoDia('M01',dia,'conta-bruno').destaque.id,'M01');
  assert.deepEqual(base.tecnicas.map(t => t.id),antes);
  const lotes = new Set(Array.from({length:100},(_,i) =>
    selecaoDoDia(null,dia,'conta-'+i).fila.slice(0,7).join(',')));
  assert.equal(lotes.size,100);
});

test('com exame marcado e nada feito, o destaque também muda todo dia', () => {
  for (const teto of [6, 12, 20]) {
    E.iniciar({ carregar: () => E.migrar({ versao: 2, config: { exame: { data: somarDias(dia, 50), desde: dia, dias: [0, 1, 2, 3, 4, 5, 6], teto } } }), salvar() {} });
    let antes;
    for (let n = 0; n < 45; n++) {
      const s = selecaoDoDia(null, somarDias(dia, n)), id = s.destaque.id;
      assert.equal(s.fila[0], id);
      assert.ok(tecnica(id).bloco <= 10, 'continua no roteiro do exame');
      assert.notEqual(id, antes, `teto ${teto}, dia ${n}`);
      antes = id;
    }
  }
  iniciar();
});

test('o reforço usa treino e quiz sem deslocar o destaque, duplicar ou alterar o histórico', () => {
  iniciar();
  const e = E.obter();
  const antes = selecaoDoDia(null, dia, 'aluno');
  const [a,b] = antes.fila.slice(30,32);
  e.treinos = [{data:dia, plano:{tecnicaId:a, testou:'quase'}}];
  const treino = selecaoDoDia(null, dia, 'aluno');
  assert.equal(treino.destaque.id, antes.destaque.id);
  assert.match(treino.sugestoes.find(s=>s.id===a).motivo,/dificuldade/);
  e.treinos = [];
  e.analises.push({data:somarDias(dia,-1), tecnicaId:b, acertos:2, total:5});
  const salvo = JSON.stringify(e);
  const quiz = selecaoDoDia(null, dia, 'aluno');
  assert.match(quiz.sugestoes.find(s=>s.id===b).motivo,/2 de 5/);
  assert.equal(new Set(quiz.fila).size,quiz.fila.length);
  assert.equal(JSON.stringify(e),salvo);
  e.analises.push({data:dia, tecnicaId:b, acertos:5, total:5});
  assert.ok(!selecaoDoDia(null,dia,'aluno').fila.includes(b));
});

test('o histórico explica a prioridade do exame sem mudar a ordem programada', () => {
  iniciar();
  const e = E.obter();
  e.config.exame = {desde:dia, data:somarDias(dia,35), dias:[0,1,2,3,4,5,6]};
  const antes = selecaoDoDia(null,dia,'exame');
  const alvo = antes.sugestoes.find(s=>s.motivo==='Plano do exame');
  assert.ok(alvo);
  e.treinos = [{data:dia,plano:{tecnicaId:alvo.id,testou:'quase'}}];
  const depois = selecaoDoDia(null,dia,'exame');
  assert.equal(depois.destaque.id,antes.destaque.id);
  assert.deepEqual(depois.sugestoes.map(s=>s.id),antes.sugestoes.map(s=>s.id));
  assert.match(depois.sugestoes.find(s=>s.id===alvo.id).motivo,/Plano do exame.*dificuldade/);
});

test('o destaque nunca repete o que já passou no quiz, com ou sem exame, até acabar', () => {
  for (const exame of [null, { data: somarDias(dia, 60), desde: dia, dias: [0, 1, 2, 3, 4, 5, 6], teto: 6 }]) {
    E.iniciar({ carregar: () => (exame ? E.migrar({ versao: 2, config: { exame } }) : null), salvar() {} });
    const feitas = new Set(), e = E.obter();
    for (let n = 0; n < 50; n++) {
      const d = somarDias(dia, n), { destaque } = selecaoDoDia(null, d);
      assert.ok(!feitas.has(destaque.id), `${destaque.id} voltou no dia ${n}${exame ? ', com exame' : ''}`);
      feitas.add(destaque.id);
      e.analises.push({ id: 'f' + n, tecnicaId: destaque.id, acertos: 5, total: 5, aprovada: true, data: d, ts: n });
      e.progresso[destaque.id] = { aprovacoes: 1, tentativas: 1, ultima: d, revisao: { proxima: somarDias(d, 1), etapa: 1 } };
    }
    assert.ok(E.revisoesPendentes(somarDias(dia, 50)).length > 20, 'as revisões continuam sendo cobradas');
  }
  // Tudo feito: o rodízio recomeça em vez de ficar sem técnica.
  E.iniciar({ carregar: () => null, salvar() {} });
  for (const t of base.tecnicas) E.obter().progresso[t.id] = { aprovacoes: 1 };
  assert.ok(selecaoDoDia(null, dia).destaque);
  iniciar();
});
