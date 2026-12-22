import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { marcosJogo } from '../../public/js/regras/conquistas-jogo.js';
import { base } from '../../public/js/nucleo/dados.js';
import * as E from '../../public/js/nucleo/estado.js';

const data = '2026-01-15';
const evento = (tipo, tecnicaId) => ({tipo, tecnicaId});
const vezes = (n,tipo,id) => Array.from({length:n},()=>evento(tipo,id));
function treino(detalhes) {
  return {data, rolas:{faixas:detalhes.map(()=>''), detalhes}};
}
const feito = (treinos,nome) => marcosJogo({treinos},data).find(c=>c.nome===nome).teste();

test('variedade, defesas e combinações exigem eventos próprios e não duplicam raspagens',()=>{
  const t=treino([{eventos:[...vezes(10,'defesa'), ...vezes(5,'combinacao'),
    ...['R01','R02','R03','R04'].map(id=>evento('raspagem',id))]}]);
  t.placar={eu:[{resultado:'raspagem',tecnicaId:'R01'}]};
  assert.ok(feito([t],'Muralha') && feito([t],'Mestre das transições'));
  assert.equal(feito([t],'Aranha'),false);
  t.placar.eu.push({resultado:'raspagem',tecnicaId:'R05'});
  assert.ok(feito([t],'Aranha'));
  assert.equal(feito([{...t,data:'2027-01-01'}],'Muralha'),false);
});

test('Especialista não conta apelido repetido, anônimo ou golpe sofrido',()=>{
  const detalhes=['A','a','B',''].map(apelido=>({apelido,eventos:[evento('finalizacao','G03')]}));
  detalhes.push({apelido:'C',eventos:[evento('finalizacao_sofrida','G03')]});
  assert.equal(feito([treino(detalhes)],'Especialista'),false);
  detalhes.at(-1).eventos.push(evento('finalizacao','G03'));
  assert.ok(feito([treino(detalhes)],'Especialista'));
});

test('Persistência requer uma nova ação na mesma técnica após cinco falhas',()=>{
  const eventos=vezes(5,'tentativa','G03');
  const t=treino([{eventos}]);
  eventos.push(evento('finalizacao','G02'),evento('finalizacao_sofrida','G03'));
  assert.equal(feito([t],'Persistência'),false);
  eventos.push(evento('tentativa','G03'));
  assert.ok(feito([t],'Persistência'));
});

test('simulações isoladas do quiz, com mescla, backup e uma única conquista',()=>{
  const dados=JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  Object.assign(base,dados,{porId:new Map(dados.tecnicas.map(t=>[t.id,t]))});
  let salvo;
  E.iniciar({carregar:()=>({versao:2,treinos:[],analises:[]}),salvar:x=>salvo=structuredClone(x)});
  const partida={estilo:'pressao',nivel:1,acertos:2,total:3,tecnicaId:'S03'};
  assert.throws(()=>E.registrarSimulacao({...partida,acertos:4}));
  const novas=[];
  E.aoConquistar(c=>novas.push(c.id));
  for(let n=0;n<19;n++) E.registrarSimulacao(partida);
  assert.equal(salvo.conquistas['jogo-estrategista'],undefined);
  const outro=structuredClone(salvo);
  outro.simulacoes.push({...outro.simulacoes[0],id:'outro'});
  E.registrarSimulacao(partida);
  E.registrarSimulacao(partida);
  assert.equal(novas.filter(x=>x==='jogo-estrategista').length,1);
  assert.equal(E.lerBackup(E.exportar()).estado.simulacoes.length,21);
  assert.equal(E.mesclar(salvo,outro).simulacoes.length,22);
  assert.deepEqual(salvo.analises,[]);
  assert.deepEqual(salvo.progresso,{});
});
