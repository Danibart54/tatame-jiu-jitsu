import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exameAtivo,lerExame,planoExame} from '../../public/js/regras/exame.js';
import {deChave,diferencaDias,somarDias} from '../../public/js/nucleo/datas.js';
import * as E from '../../public/js/nucleo/estado.js';

const {tecnicas}=JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
const roteiro=tecnicas.filter(t=>t.bloco<=10), inicio='2026-12-22', data='2027-02-19';
const base=(dias=[0,1,2,3,4,5,6],mais={})=>({config:{exame:{data,dias,desde:inicio}},analises:[],progresso:{},...mais});
// Faz um quiz como o app faz: soma a tentativa e agenda a revisão.
function quiz(e,id,dia,aprovada=true) {
  const p=e.progresso[id]??={tentativas:0,acertos:0,perguntas:0,revisao:null,dominada:false};
  e.analises.push({tecnicaId:id,data:dia,ts:e.analises.length,aprovada});
  p.tentativas++; p.perguntas+=5; p.acertos+=aprovada?5:2; p.ultima=dia;
  const venceu=p.revisao && p.revisao.proxima<=dia;
  if(!aprovada || !p.revisao && !p.dominada) p.revisao={etapa:1,proxima:somarDias(dia,1)};
  else if(venceu && p.revisao.etapa===3) { p.revisao=null; p.dominada=true; }
  else if(venceu) p.revisao={etapa:p.revisao.etapa+1,proxima:somarDias(dia,[1,3,7][p.revisao.etapa])};
}

test('data impossível, sem dias ou já passada não vira plano',()=>{
  for(const x of [null,{},{data:'2027-02-30',desde:inicio,dias:[1]},{data,desde:inicio,dias:[]},{data,desde:'2027-03-01',dias:[1]},{data:'2029-01-01',desde:inicio,dias:[1]}])
    assert.equal(lerExame(x),null);
  assert.ok(exameAtivo(base(),data));
  assert.equal(exameAtivo(base(),somarDias(data,1)),null);
  assert.equal(planoExame({config:{}},tecnicas,inicio),null);
});

test('o roteiro inteiro cabe nas semanas, sem repetir, com as obrigatórias primeiro',()=>{
  for(const dias of [[0,1,2,3,4,5,6],[1,3,5],[6]]) {
    const p=planoExame(base(dias),tecnicas,inicio), ids=p.semanas.flatMap(s=>s.novas.map(t=>t.id));
    assert.equal(new Set(ids).size,ids.length);
    assert.equal(ids.length+p.semLugar,roteiro.length);
    assert.equal(p.semLugar,0);
    assert.equal(p.prazo,59);
    assert.ok(p.semanas.every(s=>s.de>='2026-12-21' && s.ate<data));
    assert.ok(p.semanas.filter(s=>s.novas.length).every(s=>s.de<=p.limite));
    assert.ok(p.semanas.find(s=>s.novas.length).novas.slice(0,6).every(t=>t.obrigatoria));
  }
});

test('quem segue o plano vê tudo e domina as obrigatórias antes do exame',()=>{
  for(const dias of [[0,1,2,3,4,5,6],[1,2,4,6]]) {
    const e=base(dias), porDia=[];
    for(let d=inicio;d<data;d=somarDias(d,1)) {
      const {hoje:h}=planoExame(e,tecnicas,d);
      if(!dias.includes(deChave(d).getDay())) assert.equal(h.novas.length,0);
      if(dias.includes(deChave(d).getDay())) {
        if(h.novas.length) porDia.push(h.novas.length);
        h.fila.forEach((id,i)=>quiz(e,id,d,(i+Number(d.slice(-2)))%9!==0));
        const fim=planoExame(e,tecnicas,d).hoje;
        assert.equal(fim.novas.length,0,'o dia não cresce depois de cumprido');
        assert.equal(fim.fila.length,0);
      }
    }
    const p=planoExame(e,tecnicas,somarDias(data,-1));
    assert.equal(p.pendentes,0);
    assert.ok(p.dominadas>=5,'obrigatórias dominadas: '+p.dominadas);
    assert.ok(Math.max(...porDia)-Math.min(...porDia.slice(0,-3))<=3,'carga parecida: '+porDia);
  }
});

test('o que ficou para trás é redistribuído e a semana em pausa não recebe técnica',()=>{
  const p=planoExame(base(),tecnicas,'2027-01-11');
  assert.equal(p.semanas.flatMap(s=>s.novas).length,roteiro.length);
  assert.ok(p.porDia>planoExame(base(),tecnicas,inicio).porDia);
  const pausa=planoExame(base(undefined,{pausas:{'2026-12-28':{ativa:true}}}),tecnicas,inicio);
  assert.equal(pausa.semanas[1].novas.length,0);
  assert.equal(pausa.semLugar,0);
});

test('perto do exame avisa o atraso, não marca nada no dia e não some com técnica',()=>{
  const tarde=planoExame(base(),tecnicas,'2027-02-08');
  assert.ok(tarde.atrasado);
  assert.equal(tarde.semanas.flatMap(s=>s.novas).length+tarde.semLugar,roteiro.length);
  const dia=planoExame(base(),tecnicas,data);
  assert.equal(dia.prazo,0);
  assert.deepEqual(dia.hoje.fila,[]);
  assert.equal(diferencaDias(planoExame(base(),tecnicas,inicio).limite,data),12);
});

test('revisão cobrada é a das obrigatórias e a do que foi errado',()=>{
  const e=base(), outra=roteiro.filter(t=>!t.obrigatoria);
  quiz(e,'S01','2026-12-22'); quiz(e,outra[0].id,'2026-12-22'); quiz(e,outra[1].id,'2026-12-22',false);
  const {hoje:h}=planoExame(e,tecnicas,'2026-12-23');
  assert.deepEqual(h.revisoes.map(t=>t.id),['S01',outra[1].id]);
  assert.equal(h.opcionais,1);
});

test('aparelho desatualizado não apaga a data do exame ao sincronizar',()=>{
  const novo=E.migrar({versao:2,config:{exame:{data,dias:[1],desde:inicio},exameEm:'2026-12-22T10:00:00Z'},atualizadoEm:'2026-12-22T10:00:00Z'});
  const velho=E.migrar({versao:2,config:{metaTreinos:4},atualizadoEm:'2026-12-23T10:00:00Z'});
  assert.equal(E.mesclar(novo,velho).config.exame?.data,data);
  assert.equal(E.mesclar(velho,novo).config.exame?.data,data);
});
