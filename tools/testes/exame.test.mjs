import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exameAtivo,lerExame,planoExame,TETO} from '../../public/js/regras/exame.js';
import {deChave,diferencaDias,somarDias} from '../../public/js/nucleo/datas.js';
import {descansa,DESCANSO} from '../../public/js/regras/descanso.js';
import * as E from '../../public/js/nucleo/estado.js';

const {tecnicas}=JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
const roteiro=tecnicas.filter(t=>t.bloco<=10), inicio='2026-12-22', data='2027-02-19';
const base=(dias=[0,1,2,3,4,5,6],mais={})=>({config:{exame:{data,dias,desde:inicio}},analises:[],progresso:{},...mais});
// Faz um quiz como o app faz: soma a tentativa e agenda a revisão.
function quiz(e,id,dia,aprovada=true) {
  const p=e.progresso[id]??={tentativas:0,acertos:0,perguntas:0,revisao:null,dominada:false};
  e.analises.push({tecnicaId:id,data:dia,ts:e.analises.length,aprovada});
  p.tentativas++; p.perguntas+=5; p.acertos+=aprovada?5:2; p.ultima=dia;
  const venceu=p.revisao?.etapa===2 && p.revisao.proxima<=dia;
  if(aprovada) p.aprovacoes=(p.aprovacoes??0)+1;
  if(!aprovada) { p.revisao={etapa:1,proxima:somarDias(dia,1)}; p.dominada=false; }
  else if(venceu) { p.revisao=null; p.dominada=true; }
  else if(!p.dominada) p.revisao={etapa:2,proxima:somarDias(dia,DESCANSO)};
}

test('data impossível, sem dias ou já passada não vira plano',()=>{
  for(const x of [null,{},{data:'2027-02-30',desde:inicio,dias:[1]},{data,desde:inicio,dias:[]},{data,desde:'2027-03-01',dias:[1]},{data:'2029-01-01',desde:inicio,dias:[1]}])
    assert.equal(lerExame(x),null);
  assert.ok(exameAtivo(base(),data));
  assert.equal(exameAtivo(base(),somarDias(data,1)),null);
  assert.equal(planoExame({config:{}},tecnicas,inicio),null);
});

test('o roteiro inteiro cabe nas semanas, sem repetir, com as obrigatórias primeiro',()=>{
  for(const [dias,teto] of [[[0,1,2,3,4,5,6]],[[1,3,5]],[[6],0]]) {
    const e=base(dias); if(teto!==undefined) e.config.exame.teto=teto;
    const p=planoExame(e,tecnicas,inicio), ids=p.semanas.flatMap(s=>s.novas.map(t=>t.id));
    assert.equal(new Set(ids).size,ids.length);
    assert.equal(ids.length+p.semLugar,roteiro.length);
    assert.equal(p.semLugar,0);
    assert.equal(p.prazo,59);
    assert.ok(p.semanas.every(s=>s.de>='2026-12-21' && s.ate<data));
    assert.ok(p.semanas.filter(s=>s.novas.length).every(s=>s.de<=p.limite));
    assert.ok(p.semanas.find(s=>s.novas.length).novas.slice(0,6).every(t=>t.obrigatoria));
  }
});

test('quem segue o plano vê tudo, chega com as obrigatórias feitas e nunca refaz o que passou há menos de 30 dias',()=>{
  for(const dias of [[0,1,2,3,4,5,6],[1,2,4,6]]) {
    const e=base(dias), porDia=[];
    for(let d=inicio;d<data;d=somarDias(d,1)) {
      const {hoje:h}=planoExame(e,tecnicas,d);
      if(!dias.includes(deChave(d).getDay())) assert.equal(h.novas.length,0);
      if(dias.includes(deChave(d).getDay())) {
        if(h.novas.length) porDia.push(h.novas.length);
        assert.ok(h.fila.every(id=>!descansa(e.progresso[id],d)),'quem passou descansa');
        h.fila.forEach((id,i)=>quiz(e,id,d,(i+Number(d.slice(-2)))%9!==0));
        const fim=planoExame(e,tecnicas,d).hoje;
        assert.equal(fim.novas.length,0,'o dia não cresce depois de cumprido');
        assert.equal(fim.fila.length,0);
      }
    }
    const p=planoExame(e,tecnicas,somarDias(data,-1));
    assert.equal(p.pendentes,0);
    assert.equal(p.obrigatoriasFeitas,6);
    assert.ok(p.feitas>=roteiro.length-5,'feitas: '+p.feitas);
    assert.ok(Math.max(...porDia)-Math.min(...porDia.slice(0,-3))<=3,'carga parecida: '+porDia);
  }
});

test('o limite diário vale sempre, e o que não cabe é avisado sem perder obrigatória',()=>{
  assert.equal(lerExame({data,desde:inicio,dias:[1],teto:7}).teto,TETO,'limite desconhecido vira o comum');
  for(const teto of [6,12,20]) for(const dias of [[0,1,2,3,4,5,6],[1,2,3,4,5],[2,4],[6]]) for(const prazo of [5,10,24,40,90]) {
    const hoje='2026-12-31', e=base(dias); e.config.exame={data:somarDias(hoje,prazo),desde:somarDias(hoje,-30),dias,teto};
    const p=planoExame(e,tecnicas,hoje), ids=p.semanas.flatMap(s=>s.novas.map(t=>t.id)), q=[teto,dias,prazo].join('/');
    assert.equal(new Set([...ids,...p.fora]).size,roteiro.length,q);
    assert.equal(p.fora.length,p.semLugar);
    p.semanas.slice(1).forEach(s=>assert.ok(s.novas.length<=s.dias*teto,q+': semana cheia demais'));
    assert.ok(p.hoje.fila.length<=teto,q+': '+p.hoje.fila.length);
    if(ids.length>=6) assert.ok(!p.fora.some(id=>roteiro.find(t=>t.id===id).obrigatoria),q+': obrigatória de fora');
  }
});
test('quem está atrasado estuda um dia normal até o exame, com as obrigatórias feitas',()=>{
  // O caso que dava 38 quizzes em um dia: 24 dias, 20 técnicas vistas, só dias úteis.
  const hoje='2026-12-31', fim=somarDias(hoje,24), e=base([1,2,3,4,5]);
  e.config.exame={data:fim,desde:somarDias(hoje,-60),dias:[1,2,3,4,5]};
  roteiro.filter(t=>!t.obrigatoria).slice(0,20).forEach(t=>{e.progresso[t.id]={tentativas:1,acertos:5,perguntas:5,ultima:'2026-11-01',revisao:null,dominada:true};});
  const antes=planoExame(e,tecnicas,hoje), cheios=[];
  assert.ok(antes.apertado && antes.semLugar===0 && antes.hoje.fila.length>=8);
  for(let d=hoje;d<fim;d=somarDias(d,1)) {
    const {hoje:h}=planoExame(e,tecnicas,d);
    assert.ok(h.fila.length<=TETO,d+': '+h.fila.length);
    cheios.push(h.fila.length);
    // Erra uma em cada nove, sem ser sempre a primeira da fila.
    h.fila.forEach((id,i)=>quiz(e,id,d,(i+Number(d.slice(-2)))%9!==0));
    assert.equal(planoExame(e,tecnicas,d).hoje.fila.length,0,'o dia não cresce depois de cumprido');
  }
  const p=planoExame(e,tecnicas,somarDias(fim,-1));
  assert.equal(p.obrigatoriasFeitas,6);
  assert.ok(p.estudadas>=120,'estudadas: '+p.estudadas);
});
test('dias perdidos no começo da semana não viram pico no fim dela',()=>{
  const e=base([1,2,3,4,5]), quinta='2026-12-31';
  const p=planoExame(e,tecnicas,quinta);
  assert.ok(p.hoje.novas.length<=Math.ceil(roteiro.length/28)+1,'hoje: '+p.hoje.novas.length);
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
  const tarde=planoExame(base(),tecnicas,'2027-02-13');
  assert.ok(tarde.atrasado);
  assert.equal(tarde.semanas.flatMap(s=>s.novas).length+tarde.semLugar,roteiro.length);
  const dia=planoExame(base(),tecnicas,data);
  assert.equal(dia.prazo,0);
  assert.deepEqual(dia.hoje.fila,[]);
  assert.equal(diferencaDias(planoExame(base(),tecnicas,inicio).limite,data),7);
});

test('volta o que foi errado e, depois de 30 dias, a obrigatória',()=>{
  const e=base(), outra=roteiro.filter(t=>!t.obrigatoria);
  quiz(e,'S01','2026-12-22'); quiz(e,outra[0].id,'2026-12-22'); quiz(e,outra[1].id,'2026-12-22',false);
  const {hoje:h}=planoExame(e,tecnicas,'2026-12-23');
  assert.deepEqual(h.revisoes.map(t=>t.id),[outra[1].id],'só a errada: as outras duas descansam');
  assert.equal(h.opcionais,0);
  const depois=planoExame(e,tecnicas,somarDias('2026-12-22',DESCANSO)).hoje;
  assert.deepEqual(depois.revisoes.map(t=>t.id),['S01',outra[1].id]);
  assert.equal(depois.opcionais,1);
});

test('aparelho desatualizado não apaga a data do exame ao sincronizar',()=>{
  const novo=E.migrar({versao:2,config:{exame:{data,dias:[1],desde:inicio},exameEm:'2026-12-22T10:00:00Z'},atualizadoEm:'2026-12-22T10:00:00Z'});
  const velho=E.migrar({versao:2,config:{metaTreinos:4},atualizadoEm:'2026-12-23T10:00:00Z'});
  assert.equal(E.mesclar(novo,velho).config.exame?.data,data);
  assert.equal(E.mesclar(velho,novo).config.exame?.data,data);
});
