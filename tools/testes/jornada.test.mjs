import {ROTAS} from '../../public/js/nucleo/rotas.js';
// Jornada: o que junta os dois apps, as ligações, as cores e a montagem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { somarDias } from '../../public/js/nucleo/datas.js';
import { juntarDias, juntarPesos, juntarSemanas, trancados } from '../../jornada/src/regras/dias.ts';
import { ligar, MINIMO } from '../../jornada/src/regras/ligacoes.ts';
import { marcaDoCodigo } from '../prato/marca.mjs';
import { arquivosDoReact, atualizarReact } from '../versionar.mjs';

const RAIZ = new URL('../../', import.meta.url), ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replaceAll('\r', '');
const H = '2026-12-29', d = (n) => somarDias(H, -n), comida = (data, kcal, c = 100) => ({ id: data + kcal, data, kcal, p: 50, c, g: 20, fibra: 5, nome: 'x', gramas: 1, alimentoId: '', refeicao: 'almoco', origem: '', editadoEm: '' });
import {analisarEvolucao, analisarRecuperacao, desempenhoIntegrado, planejarSemana} from '../../jornada/src/regras/agentes.ts';
const refeicoes=lista=>lista.flatMap(x=>['almoco','jantar'].map(refeicao=>({...x,refeicao,kcal:x.kcal/2,p:x.p/2,g:x.g/2,c:x.c/2,fibra:x.fibra/2})));
const juntar = (o = {}, n = 6) => juntarDias({ treinos: [], analises: () => 0, contou: () => false, corpo: () => ({}), comidas: [], agua: () => 0, repouso: 1800, ...o }, d(n), H);

test('cada lado conta por cuidado, não por acertar a meta', () => {
  const l = juntar({ treinos: [{ id: 'a', data: d(2), duracaoMin: 60 }, { id: 'b', data: d(2), duracaoMin: 30 }], contou: (x) => x === d(2) || x === d(1), comidas: [comida(d(2), 4000), comida(d(1), 400), comida(d(9), 2000)] });
  assert.equal(l.length, 7);
  const dia = (n) => l.find((x) => x.data === d(n));
  assert.deepEqual([dia(2).minutos, dia(2).treinos, dia(2).tatame, dia(2).prato], [90, 2, true, true], 'comer acima da meta não quebra a trança');
  assert.equal(dia(1).prato, false, 'dia com um lanche só não está anotado');
  assert.equal(trancados(l), 1);
});
test('peso dos dois apps vira uma linha só, e o do Prato vence no mesmo dia', () => {
  assert.deepEqual(juntarPesos([{ data: d(1), peso: 84 }, { data: d(0), cintura: 90 }], [{ data: d(3), kg: 86 }, { data: d(1), kg: 99 }, { data: d(2), kg: 3 }]), [{ data: d(3), peso: 86 }, { data: d(1), peso: 84 }]);
});
test('semana sem medida fica vazia, sem número inventado', () => {
  const s = ['2026-12-14', '2026-12-21', '2026-12-28'].map((seg) => ({ seg, treinos: 1, horas: 1, dominadas: 2, acerto: null }));
  const r = juntarSemanas(s, juntar({ comidas: refeicoes([comida('2026-12-23', 2000), comida('2026-12-24', 2000), comida('2026-12-29', 2000)]) }), [{ data: '2026-12-15', peso: 85 }], [], { sexo: 'h', altura: 178 });
  assert.deepEqual(r.map((x) => [x.proteina, x.peso, x.gordura]), [[null, 85, null], [50, null, null], [null, null, null]]);
});

const plano = { objetivo: 'perder', mudanca: -400, gasto: 2500, treino: { kcal: 2400, p: 160, c: 280, g: 65 }, descanso: { kcal: 2100, p: 160, c: 210, g: 65 } };
const entrada = (o = {}) => ({ dias: juntar({}, 90), treinosDesde: null, plano, perfil: { treinosSemana: 3 }, peso: 85, ritmo: null, exame: null, gordura: [], hoje: H, diasComDor: 0, ...o }), ids = (o) => ligar(entrada(o)).map((x) => x.id);
test('sem dados, nenhuma ligação', () => { assert.deepEqual(ids(), []); assert.deepEqual(ids({ plano: null }), []); });
test('exame perto pausa o corte, e só o corte', () => {
  assert.deepEqual(ids({ exame: somarDias(H, 10) }), ['exame']);
  assert.deepEqual(ligar(entrada({ exame: somarDias(H, 10) }))[0].ajuste.aplicar, { objetivo: 'manter' });
  for (const o of [{ exame: somarDias(H, 15) }, { exame: d(1) }, { exame: somarDias(H, 5), plano: { ...plano, objetivo: 'manter', mudanca: 0 } }]) assert.deepEqual(ids(o), []);
});
test('dor repetida vem antes do peso caindo rápido', () => {
  const ritmo = { semana: -1.2, pesagens: 8, dias: 28 };
  assert.deepEqual(ids({ ritmo }), ['rapido']);
  assert.deepEqual(ids({ ritmo, diasComDor: 3 }), ['dor']);
});
test('o número de treinos do plano é acertado pelo que aconteceu', () => {
  const treinos = Array.from({ length: 28 }, (_, i) => i + 1).filter((i) => i % 7 === 0).map((i) => ({ id: `t${i}`, data: d(i), duracaoMin: 60 }));
  const l = ligar(entrada({ dias: juntar({ treinos }, 90), treinosDesde: d(60) }));
  assert.deepEqual(l[0].ajuste.aplicar, { treinosSemana: 1 });
  assert.deepEqual(ids({ dias: juntar({ treinos }, 90), treinosDesde: d(10) }), [], 'com menos de quatro semanas, não conclui');
});
test('energia e comida só se ligam com dias bastantes dos dois lados', () => {
  const monta = (n) => { const comidas = [], energia = {}; for (let i = 0; i < n; i++) { comidas.push(comida(d(4 * i + 2), 2400), comida(d(4 * i + 4), 1200)); energia[d(4 * i + 1)] = 2; energia[d(4 * i + 3)] = 1; } return juntar({ comidas:refeicoes(comidas), meta:()=>({...plano.treino,kcal:2200}), corpo: (x) => (x in energia ? { energia: energia[x] } : {}) }, 90); };
  assert.ok(ids({ dias: monta(MINIMO) }).includes('energia'));
  assert.ok(!ids({ dias: monta(MINIMO - 1) }).includes('energia'));
});
test('no máximo três ligações, da mais urgente para a menos', () => {
  const treinos = Array.from({ length: 8 }, (_, i) => ({ id: `t${i}`, data: d(i * 3 + 1), duracaoMin: 60 })), comidas = Array.from({ length: 28 }, (_, i) => comida(d(i), 2000, 90));
  const l = ligar(entrada({ dias: juntar({ treinos, comidas:refeicoes(comidas), meta:()=>plano.treino, contou: () => true }, 90), treinosDesde: d(60), perfil: { treinosSemana: 5 }, exame: somarDias(H, 3), gordura: [{ data: d(50), valor: 24 }, { data: d(2), valor: 21 }] }));
  assert.deepEqual(l.map((x) => x.id), ['exame', 'treinos', 'carbo']);
  assert.ok(!/\bIMC\b/.test(JSON.stringify(l)));
});

test('montagem e service worker em dia', () => {
  assert.equal(JSON.parse(ler('jornada/montagem.json')).codigo, marcaDoCodigo('jornada'), 'rode npm run build em prato/');
  const sw = ler('public/jornada/sw.js');
  assert.equal(atualizarReact(sw, 'jornada'), sw, 'rode node tools/versionar.mjs');
  assert.ok(sw.includes("startsWith('jornada-')") && ler('public/sw.js').includes('(prato|jornada)'));
  const lista = arquivosDoReact('jornada');
  for (const a of ['../js/nucleo/estado.js', '../js/nucleo/firebase-config.js', '../data/biblioteca.json', '../prato/data/alimentos.json', 'app.js']) assert.ok(lista.includes(a), a);
  assert.ok(!/firebaseConfig\s*=\s*\{/.test(ler('public/jornada/app.js')), 'a chave do Firebase fica em um arquivo só');
});
test('a Jornada não grava por conta própria: só pelas funções dos dois apps', () => {
  for (const a of ['main.tsx', 'dados.ts', 'tatame.ts', 'telas/Hoje.tsx', 'telas/Treino.tsx', 'telas/Evolucao.tsx']) assert.ok(!/setItem|indexedDB/.test(ler(`jornada/src/${a}`)), a);
});
test('as cores da Jornada têm contraste nos dois temas', () => {
  const css = ler('jornada/src/estilo.css'), blocos = [...css.matchAll(/:root[^{]*\{([^}]*--fundo[^}]*)\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((x) => [x[1].slice(2), x[2]])));
  assert.equal(blocos.length, 3);
  assert.deepEqual(blocos[1], blocos[2]);
  const luz = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const razao = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const PARES = [['tinta', 'fundo', 4.5], ['tinta', 'carta', 4.5], ['tinta', 'carta-2', 4.5], ['tinta-2', 'fundo', 4.5], ['tinta-2', 'carta', 4.5], ['tinta-2', 'carta-2', 4.5], ['sobre-acao', 'acao', 4.5], ['giz', 'noite', 4.5], ['giz-2', 'noite', 4.5], ['giz', 'noite-2', 4.5], ['tatame', 'carta', 3], ['prato', 'carta', 3], ['alerta', 'carta', 3], ['bom', 'carta', 3], ['borda', 'carta', 3]];
  for (const [i, t] of [blocos[0], { ...blocos[0], ...blocos[1] }].entries()) for (const [a, b, min] of PARES) assert.ok(razao(t[a], t[b]) >= min, `${i ? 'escuro' : 'claro'}: ${a} sobre ${b} = ${razao(t[a], t[b]).toFixed(2)}`);
});

test('refeições parciais, metas por data e peso médio independente da tendência',()=>{
  const dias=juntar({comidas:[comida(d(2),2300),...refeicoes([comida(H,2100),comida(d(1),2000)])],
    meta:data=>({...plano.treino,kcal:data===H?2100:2800,p:data===H?50:80})});
  const e=analisarEvolucao(dias);
  assert.deepEqual([e.registrados,e.validos,e.kcal,e.metaProteina,e.naFaixa],[3,2,2050,1,1]);
  const [s]=juntarSemanas([{seg:d(1),acerto:0}],dias,[{data:d(1),peso:80},{data:H,peso:82}],[],{});
  assert.equal(s.peso,81);
  assert.notEqual(s.tendencia,s.peso);
  assert.deepEqual([s.alvo,s.adesao,s.acerto],[2450,50,0]);
  assert.equal(analisarEvolucao(juntar({comidas:refeicoes([comida(H,2200)])})).kcal,null);
});
test('recuperação preserva falta de informação e prioriza dor',()=>{
  assert.equal(analisarRecuperacao(juntar()).estado,'insuficiente');
  const r=analisarRecuperacao(juntar({treinos:[{data:H,dor:'sim',intensidade:'forte'}]}));
  assert.equal(r.estado,'dor');
  const agenda=planejarSemana(H,[0,2,4],r.estado,'guarda',true);
  assert.equal(agenda.length,7);
  assert.ok(agenda.every(x=>x.atividade==='Recuperação'));
});
const RE=await import('../../jornada/src/regras/recado.ts'), ME=await import('../../jornada/src/regras/mes.ts');
test('a caixa única lê treino e corpo, e nunca registra o que não aconteceu',()=>{
  const l=x=>{const r=RE.lerRecado(x);return [r.treino?[r.treino.minutos,r.treino.intensidade,r.treino.kimono,r.treino.tipos.join('+'),r.treino.dor].join():null,r.corpo??null,r.resto];};
  const casos={
    'treinei 90 min forte':['90,forte,gi,aula,nao',null,[]],
    'treinei uma hora e meia sem kimono, rolei pesado':['90,forte,nogi,aula+rola,nao',null,[]],
    'treinei 1h30 leve, comi 2 ovos e 1 banana':['90,leve,gi,aula,nao',null,['comi 2 ovos e 1 banana']],
    'treinei 60 min com dor forte no ombro':['60,media,gi,aula,sim',{dor:2},[]],
    'dormi mal e estou cansado':[null,{sono:0,energia:0},[]],
    'acordei bem disposto':[null,{sono:2,energia:2},[]],
    'bebi 500 ml de água e dormi bem':[null,{sono:2},['bebi 500 ml de água']],
    'fiz drill 40 min':['40,media,gi,drill,nao',null,[]],
  };
  for(const [frase,certo] of Object.entries(casos)) assert.deepEqual(l(frase),certo,frase);
  for(const frase of ['não treinei hoje','vou treinar amanhã','ontem treinei 90 min','quero treinar 90 min','treinei pouco?','treinei perna na academia 50 min','comi arroz, feijão e frango','peso 84,5','corri 30 min','','treinei 90 min e não senti dor'])
    assert.deepEqual(l(frase),[null,null,[frase]],frase);
  assert.equal(RE.lerRecado('treinei 900 min').treino.minutos,null,'duração impossível vira a de costume');
});
test('relatório do mês: cada público recebe a sua parte, sem dado pessoal nem número quebrado',()=>{
  const evo=analisarEvolucao(juntar({treinos:[{id:'a',data:d(2),duracaoMin:90}],comidas:refeicoes([comida(d(2),2000),comida(d(1),2100)]),meta:()=>({kcal:2100,p:50,c:200,g:60})},27)), vazio=analisarEvolucao(juntar({},27)), rec=analisarRecuperacao(juntar({},27));
  const m={inicio:'2 dez',fim:'29 dez',evo,antes:vazio,rec,peso:84.4,difPeso:-0.8,gordura:21,difGordura:null,magra:66,objetivo:'Perder gordura',meta:{kcal:2100,p:150},quiz:{acertos:40,total:50},dominadas:3,estudadas:'20 de 198 técnicas',aplicou:['Armlock (3×)'],sofreu:[],familias:['Raspagens']};
  const n=ME.textoDoMes(m,'nutri'), p=ME.textoDoMes(m,'professor');
  assert.ok(n.includes('Peso médio: 84,4 kg, −0,8 kg') && !n.includes('quiz') && !n.includes('Armlock'));
  assert.ok(p.includes('80% de 50 perguntas') && p.includes('Armlock') && !p.includes('Peso') && !p.includes('kcal'));
  const nada=ME.textoDoMes({...m,evo:vazio,peso:null,difPeso:null,gordura:null,magra:null,objetivo:'',meta:null,quiz:{acertos:0,total:0},aplicou:[],familias:[]},'nutri');
  assert.ok(!/NaN|undefined|null|Infinity/.test(n+p+nada));
});
const RT=await import('../../jornada/src/regras/reta.ts'), ES=await import('../../jornada/src/regras/ese.ts'), AN=await import('../../jornada/src/regras/ano.ts');
const BU=await import(new URL('../../jornada/src/regras/busca.ts',import.meta.url));
test('busca única: junta os três apps, mostra a última vez que comeu e toda tela existe',()=>{
  const arroz={id:'t3',n:'Arroz branco cozido',g:[128,2.5,28,0.2,1.6],m:{}}, f={tecnicas:(q)=>/arm/.test(q)?[{id:'G02',nome:'Armlock da guarda fechada',posicao_partida:'Guarda fechada'}]:[],guias:()=>[],comidas:(q)=>/arroz/.test(q)?[{alimento:arroz,certeza:1},{alimento:{...arroz,id:'x'},certeza:0.3}]:[],diario:[{data:'2026-12-20',alimentoId:'t3'},{data:'2026-12-28',alimentoId:'t3'}],feita:(id)=>id==='G02'};
  assert.deepEqual(BU.procurar('armlock',f).tecnicas,[{app:'tatame',href:'/#/tecnica/G02',nome:'Armlock da guarda fechada',meta:'Guarda fechada · feita'}]);
  assert.deepEqual(BU.procurar('arroz',f).comidas.map(c=>[c.alimento.id,c.ultima,c.vezes]),[['t3','2026-12-28',2]]);
  assert.ok(BU.procurar('copia seguranca',f).telas.some(x=>x.href==='#/copia'));
  assert.ok(BU.procurar('marmita',f).telas.some(x=>x.href==='/prato/#/plano'));
  assert.ok(BU.procurar('zzzz',f).nada && !BU.procurar(' ',f).nada && !BU.procurar('a',f).telas.length);
  assert.equal(new Set(BU.TELAS.map(x=>x.href)).size,BU.TELAS.length,'tela repetida');
  const jornada=readFileSync(new URL('../../jornada/src/main.tsx',import.meta.url),'utf8'), prato=readFileSync(new URL('../../prato/src/main.tsx',import.meta.url),'utf8');
  for(const x of BU.TELAS) { const r=x.href.split('#/')[1].split(/[/#]/)[0]; assert.ok(x.app==='tatame'?r in ROTAS:new RegExp('\\b'+r+': \\[').test(x.app==='prato'?prato:jornada),x.href); }
});
test('semana do exame: todas as obrigatórias passam antes da antevéspera, e o fim é leve',()=>{
  const l=Array.from({length:6},(_,i)=>({id:'T'+i,nome:'Técnica '+i,feita:i<2})), dias=[7,6,5,4,3,2,1,0].map(f=>RT.planejarReta(f,l,true));
  assert.deepEqual([RT.faltaPouco(null,H),RT.faltaPouco(somarDias(H,8),H),RT.faltaPouco(somarDias(H,7),H),RT.faltaPouco(H,H),RT.faltaPouco(d(1),H)],[null,null,7,0,null]);
  assert.equal(new Set(dias.flatMap(x=>x.tecnicas.map(t=>t.id))).size,6);
  assert.ok(dias[0].tecnicas.every(t=>!t.feita),'o que falta vem primeiro');
  assert.ok(dias.slice(-2).every(x=>!x.tecnicas.length));
  assert.ok(dias[0].comida.includes('Pare o corte') && !RT.planejarReta(5,l,false).comida.includes('corte'));
  assert.deepEqual(RT.planejarReta(4,[],false).tecnicas,[]);
});
test('e se: usa as travas do Prato e nunca promete data que não existe',()=>{
  const pf={sexo:'h',nascimento:'1996-05-10',altura:180,objetivo:'perder',ritmo:'normal',rotina:'misto',treinosSemana:4,minutosTreino:90,metaPeso:85,condicoes:[],evitar:[],refeicoesDia:4,gastoMedido:0,metaCardio:0,jeito:[],variacao:0,diasTreino:[0,1,3,4],horaTreino:'',horasDia:{}}, corpo={peso:93,gordura:18,data:H}, v=o=>ES.simularPlano(pf,corpo,{...ES.escolhasDe(pf),...o});
  const base=v({}), mais=v({treinosSemana:6}), cardio=v({metaCardio:150}), firme=v({ritmo:'firme'});
  assert.ok(mais.kcal>base.kcal && base.semanas>0);
  assert.ok(cardio.porSemana<=base.porSemana && cardio.semanas<=base.semanas && cardio.kcal===base.kcal,'cardio não muda a média do plano');
  assert.ok(firme.porSemana>=-0.93*0.7-0.01 && firme.porSemana<=base.porSemana,'nunca passa de 0,7% por semana');
  assert.equal(ES.simularPlano({...pf,metaPeso:100},corpo,ES.escolhasDe(pf)).semanas,null,'meta para o outro lado não tem data');
  assert.equal(ES.simularPlano({...pf,condicoes:['gestante']},corpo,ES.escolhasDe(pf)),null);
  assert.equal(ES.simularPlano({...pf,sexo:''},corpo,ES.escolhasDe(pf)),null);
});
test('seu ano: soma só o ano pedido, sem número quebrado, e a mensagem não leva peso',()=>{
  const f={ano:'2026',treinos:[{data:'2026-01-05',duracaoMin:90},{data:'2026-01-12',duracaoMin:60},{data:'2026-03-02'},{data:'2025-12-29',duracaoMin:60}],dominadas:['2026-02-01','2025-02-01'],quiz:{acertos:40,perguntas:50,dias:[]},golpes:[['Armlock',5]],diasDeComida:['2026-01-05','2026-01-05','2025-01-01'],cardioMin:30,pesos:[{data:'2026-01-01',peso:90},{data:'2026-12-01',peso:84.5}],cintura:[],gordura:[{data:'2026-05-01',valor:20}]};
  const a=AN.resumirAno(f);
  assert.deepEqual([a.treinos,a.horas,a.meses[0],a.meses[2],a.melhorMes,a.maiorSequencia,a.dominadas,a.diasDeComida,a.corpo],[3,2.5,2,1,{nome:'janeiro',n:2},2,1,1,[['Peso','90 → 84,5 kg']]]);
  assert.ok(!/kg|Peso|NaN|undefined/.test(AN.textoDoAno(a)) && AN.textoDoAno(a).includes('80% certas'));
  const vazio=AN.resumirAno({...f,ano:'2027',quiz:{acertos:0,perguntas:0,dias:[]},cardioMin:0,golpes:[]});
  assert.ok(vazio.vazio && vazio.melhorMes===null && !/NaN/.test(JSON.stringify(vazio)));
});
const FE=await import('../../jornada/src/regras/fechamento.ts');
test('a semana fecha no domingo e sai com um ajuste só, o que mais pesa',()=>{
  assert.deepEqual(['2026-12-27','2026-12-28','2026-12-31','2027-01-03'].map(FE.semanaFechada),['2026-12-21','2026-12-21','2026-12-21','2026-12-28']);
  assert.deepEqual(['2026-12-27','2026-12-28','2026-12-29'].map(FE.horaDeFechar),[true,true,false]);
  const dia=(i,o={})=>({data:somarDias('2026-12-21',i),treinos:0,minutos:0,fortes:0,agua:0,valido:true,comeu:{kcal:2000,p:150,c:200,g:60,fibra:20},alvo:{kcal:2100,p:140,c:220,g:60},...o});
  const semana=(f=()=>({}))=>Array.from({length:7},(_,i)=>dia(i,f(i))), antes=Array.from({length:7},(_,i)=>dia(i-7,{treinos:i<2?1:0,minutos:i<2?60:0}));
  const fechar=(o={})=>FE.fecharSemana({semana:semana(i=>({treinos:i<3?1:0,minutos:i<3?90:0})),antes,marcados:3,agendaMarcada:true,pesos:[{data:'2026-12-16',peso:85},{data:'2026-12-23',peso:84.6}],ligacoes:[],temPlano:true,...o});
  const f=fechar(), t=FE.frases(f);
  assert.deepEqual([f.feitos,f.minutos,f.difTreinos,f.anotados,Math.round(f.difKcal),+f.difPeso.toFixed(1)],[3,270,1,7,-100,-0.4]);
  assert.equal(f.ajuste.titulo,'Repetir a semana');
  assert.deepEqual(t.treino,['3 dias de treino, 4,5 h no tatame.','1 dia a mais que na semana anterior.']);
  assert.ok(t.corpo[0].includes('0,4 kg a menos') && t.comida[1].includes('100 abaixo da meta'));
  const titulo=o=>fechar(o).ajuste.titulo;
  assert.equal(titulo({ligacoes:[{id:'x',boa:true,titulo:'Boa'},{id:'dor',titulo:'Dor repetida',motivo:'m',acao:'a'}]}),'Dor repetida');
  assert.equal(titulo({temPlano:false}),'Completar o perfil no Prato');
  assert.equal(titulo({semana:semana(i=>i<3?{treinos:1}:{comeu:null,valido:false})}),'Anotar a comida em mais dias');
  assert.equal(titulo({semana:semana(i=>({treinos:i<3?1:0,comeu:{kcal:2000,p:80,c:1,g:1,fibra:1}}))}),'Chegar na proteína em mais dias');
  assert.equal(titulo({marcados:5}),'Acertar os dias de treino');
  assert.equal(titulo({marcados:5,agendaMarcada:false}),'Repetir a semana','sem dias marcados não cobra treino');
  const nada=fechar({semana:semana(()=>({comeu:null,valido:false,alvo:undefined})),pesos:[]});
  assert.ok(nada.vazia && FE.frases(nada).comida[0]==='Nenhuma comida anotada.');
  assert.ok(!/NaN|undefined|null/.test(JSON.stringify([t,FE.frases(nada)])));
});
test('energia usa a meta de carboidratos da véspera e exige seis pares por grupo',()=>{
  const l=Array.from({length:13},(_,i)=>({data:d(12-i),treinos:1,valido:true,comeu:{c:200},alvo:{c:i%2?250:150},energia:i%2?2:0}));
  assert.equal(desempenhoIntegrado(l.slice(1)).diferenca,null);
  assert.equal(desempenhoIntegrado(l).diferenca,2);
  delete l[0].alvo;
  assert.equal(desempenhoIntegrado(l).diferenca,null);
});
const PS=await import('../../jornada/src/regras/passos.ts');
test('primeiros passos: na ordem em que um destrava o outro, e some quando acaba',()=>{
  const nada={conta:false,perfil:false,fita:false,dias:false,treino:false,comida:false,avisos:false,dispensados:[]}, ids=o=>PS.passosQueFaltam({...nada,...o}).map(x=>x.id);
  assert.deepEqual(ids(),['conta','perfil','treino','comida','avisos','copia'],'sem perfil, fita e dias ainda não fazem sentido');
  assert.deepEqual(ids({conta:true,perfil:true}).slice(0,2),['fita','dias']);
  assert.deepEqual(ids({conta:true,perfil:true,fita:true,dias:true,treino:true,comida:true,avisos:true,dispensados:['copia']}),[]);
});
const CP=await import('../../jornada/src/regras/copia.ts');
test('cópia dos três: vai e volta igual, com e sem senha, e não aceita arquivo estragado',async()=>{
  const c={em:'2026-12-31T10:00:00Z',tatame:JSON.stringify({app:'tatame',estado:{treinos:[],analises:[],nota:'ação 🥋'}}),prato:JSON.stringify({app:'prato',estado:{}}),fotos:[{data:'2026-12-01',pose:'frente',peso:84.5,imagem:'data:image/jpeg;base64,'+Buffer.from('foto').toString('base64')}]};
  const limpa=await CP.fechar(c), cifrada=await CP.fechar(c,'três faixas');
  assert.deepEqual(await CP.abrir(limpa),c);
  assert.deepEqual(await CP.abrir(cifrada,'três faixas'),c);
  assert.deepEqual([CP.pedeSenha(limpa),CP.pedeSenha(cifrada)],[false,true]);
  assert.ok(!cifrada.includes('ação')&&!cifrada.includes('2026-12-01')&&!cifrada.includes('base64'),'com senha, nada fica legível além da data da cópia');
  assert.notEqual(cifrada,await CP.fechar(c,'três faixas'),'sal novo a cada cópia');
  await assert.rejects(CP.abrir(cifrada,'outra'),/senha/);
  for(const ruim of ['','{','[]','{"app":"tatame"}','{"app":"jornada","tipo":"copia"}','{"app":"jornada","tipo":"copia","versao":9}'])await assert.rejects(CP.abrir(ruim),Error,ruim);
  const suja=JSON.parse(limpa);suja.em='<b>';suja.fotos=[{data:'x',pose:'frente',imagem:c.fotos[0].imagem},{data:'2026-12-01',pose:'frente',imagem:'data:text/html;base64,AAAA'},{data:'2026-12-01',pose:'lado',imagem:'javascript:1'},null];
  assert.deepEqual([(await CP.abrir(JSON.stringify(suja))).fotos.length,(await CP.abrir(JSON.stringify(suja))).em],[0,'']);
  assert.equal(await CP.paraImagem(c.fotos[0].imagem).text(),'foto');
});

import { coordenarDia, descobrirPadroes, orientarRotina, lerEixos } from '../../jornada/src/regras/pessoal.ts';

test('prontidão distingue check-in incompleto, pausa e dor mesmo sem outras respostas',()=>{
  const l=juntar();
  assert.equal(coordenarDia(l,false).nota,null);
  assert.equal(coordenarDia(l,false).modo,'incompleto');
  l.at(-1).dor=2;
  assert.equal(coordenarDia(l,true).modo,'dor');
  Object.assign(l.at(-1),{dor:0,energia:2,sono:2});
  assert.equal(coordenarDia(l,true).nota,null);
  const dia=coordenarDia(l,false);
  assert.equal(dia.nota,100);
  assert.equal(dia.cobertura,'baixa');
  assert.equal(dia.fatores.filter(([, ,x])=>x==null).length,2);
  assert.match(orientarRotina('dor',true,true),/dolorosos/);
});

test('prontidão considera só a refeição de ontem e limita a influência da carga a sete dias',()=>{
  const l=juntar({corpo:()=>({dor:0,energia:2,sono:2}),meta:()=>plano.descanso,
    comidas:refeicoes([comida(d(1),1680),comida(H,3000)]),
    treinos:[0,1,7].map(i=>({data:d(i),intensidade:'forte'}))},8);
  const r=coordenarDia(l,false);
  assert.equal(r.cobertura,'alta');
  assert.equal(r.nota,92);
  l.at(-1).energia=0;
  assert.equal(coordenarDia(l,false).modo,'leve');
  l.at(-1).dor=2;
  assert.equal(coordenarDia(l,false).nota,null);
});

test('descobertas separam a véspera do próprio dia, sem completar diários vazios',()=>{
  const l=Array.from({length:13},(_,i)=>({data:d(12-i),treinos:2,energia:i%2?2:0,sono:i%2?2:1,
    agua:i%2?1000:3000,valido:true,alvo:{agua:2000,p:125},comeu:{p:i%2?100:130}}));
  const grupos=descobrirPadroes(l);
  for(const g of grupos) assert.deepEqual(g.medias,[2,0]);
  l[0].agua=0;
  l[0].valido=false;
  l[1].sono=undefined;
  for(const g of descobrirPadroes(l)) assert.equal(g.medias,null);
});

test('DNA só destaca eixos com amostra e indica distância entre quiz e prática',()=>{
  const eixos=[{nome:'Guarda',teoria:100,perguntas:7,pratica:100,relatos:2},
    {nome:'Quedas',teoria:85,perguntas:10,pratica:55,relatos:7},
    {nome:'Defesa',teoria:100,perguntas:1,pratica:75,relatos:5}];
  const r=lerEixos(eixos);
  assert.equal(r.destaque.nome,'Defesa');
  assert.equal(r.lacuna.nome,'Quedas');
  assert.equal(lerEixos(eixos.slice(0,1)).destaque,undefined);
});

import { compararRotina } from '../../jornada/src/regras/rotina.ts';
test('rotina compara só dias com diário suficiente e conta treinos duplos uma vez',()=>{
  const d = Array.from({length:12},(_,i)=>({valido:true,treinos:i<6?2:0,analises:i<2?1:0,comeu:{kcal:i<6?2100:1900,p:90}}));
  const r = compararRotina([...d,{treinos:1, valido:false, comeu:null}]);
  assert.deepEqual([r.suficiente,r.com.total,r.com.estudo,r.com.kcal,r.sem.kcal,r.semDiario],[true,6,2,2100,1900,1]);
  assert.equal(compararRotina(d.slice(1)).suficiente,false);
  assert.equal(compararRotina([]).sem.kcal,null);
});
