import {test} from 'node:test';
import assert from 'node:assert/strict';
import {disponibilidade,prolongarPausa} from '../videos/disponibilidade.mjs';

const modelo='gemini-3.6-flash', agora=Date.parse('2026-01-15T12:00Z'), hora=3600000;
const cota={modelo,limites:{rpd:18,rpm:4,tpm:225000},uso:{rpd:4,rpm:0,tpm:0},videoSeg:30,tetoVideo:25920};
const gerar=(...estados)=>estados.map((estado,i)=>({modelo,em:agora-(estados.length-1-i)*60000,estado,id:'PRIVADO'}));

test('pausas de serviço e de cota respeitam o prazo maior e omitem dados privados',()=>{
  const historico=gerar(429,503,503);
  historico.unshift({modelo,estado:503,em:agora-24*hora});
  const resumo=disponibilidade({modelo,servicoAte:agora+hora},{...cota,ate:agora+2*hora,motivo:'PRIVADO'},historico,agora);
  assert.match(resumo,/3 pedidos em 24 h: 0 respondidos, 2 fora do ar \(HTTP 5xx\), 0 sem resposta no prazo, 1 no limite de uso/);
  assert.match(resumo,/14:00:00/);
  assert.match(resumo,/Troca automática desativada/);
  assert.doesNotMatch(resumo,/Reserva gemini/);
  assert.doesNotMatch(resumo,/PRIVADO/);
});

test('erros seguidos ampliam a pausa, sem modificar o histórico ou criar chamadas',()=>{
  for(const [n,horas] of [[2,1],[3,2],[5,4]]) {
    const lote={servicoAte:agora+hora};
    const historico=gerar(...Array(n).fill(503));
    const copia=structuredClone(historico);
    assert.equal(prolongarPausa(lote,historico,n-1,agora),n>=3);
    assert.equal(lote.servicoAte,agora+horas*hora);
    assert.deepEqual(historico,copia);
  }
});

test('consultas, limites e respostas recebidas não estendem uma pausa de serviço',()=>{
  const lote={servicoAte:agora+hora};
  const h=gerar(503,503,503);
  assert.equal(prolongarPausa(lote,h,h.length,agora),false);
  assert.equal(prolongarPausa({},h,0,agora),false);
  for(const estado of [429,'recebido','reservado']) {
    assert.equal(prolongarPausa(lote,gerar(503,503,503,estado),0,agora),false);
  }
  assert.equal(lote.servicoAte,agora+hora);
  assert.match(disponibilidade({modelo}, {...cota,limites:null},[],agora),/incompatível/);
});

test('o relatório separa principal e reserva, queda e demora',t=>{
  const antes=process.env.GEMINI_ALTERNATIVA_GRATUITA;
  t.after(()=>{ if(antes===undefined) delete process.env.GEMINI_ALTERNATIVA_GRATUITA; else process.env.GEMINI_ALTERNATIVA_GRATUITA=antes; });
  const reserva='gemini-3.8-flash';
  process.env.GEMINI_ALTERNATIVA_GRATUITA=JSON.stringify({modelo:reserva,gratuito:true,videoConfirmado:true,rpm:5,tpm:250000,rpd:20});
  const h=[...gerar(503,504),{modelo:reserva,em:agora-1000,estado:504},{modelo:reserva,em:agora,estado:'recebido'}];
  const resumo=disponibilidade({modelo},cota,h,agora);
  assert.match(resumo,/Principal gemini-3\.6-flash · 2 pedidos em 24 h: 0 respondidos, 1 fora do ar \(HTTP 5xx\), 1 sem resposta no prazo/);
  assert.match(resumo,/Reserva gemini-3\.8-flash · 2 pedidos em 24 h: 1 respondidos, 0 fora do ar \(HTTP 5xx\), 1 sem resposta no prazo/);
  assert.match(resumo,/2 falhas seguidas do principal/);
});
