import test from 'node:test';
import assert from 'node:assert/strict';
import {loteProva,tamanhoProva,montarPedido} from '../videos/prova-cega.mjs';

const perguntas=Array.from({length:100},(_,i)=>({id:'Q'+i,enunciado:'Situação '+i,alternativas:['a','b','c','d'],correta:0}));
const base={tecnicas:[{id:'G01',bloco:1,perguntas}],registro:{},comSelo:new Set(),disponivel:225000};
test('prova começa com 64, cresce com resposta completa, recua após uma resposta parcial',()=>{
  assert.equal(loteProva(base).length,64);
  assert.equal(loteProva({...base,ultima:{enviadas:64,validas:64}}).length,80);
  assert.equal(tamanhoProva({enviadas:96,validas:96}),96);
  assert.equal(tamanhoProva({enviadas:64,validas:63}),32);
  assert.equal(tamanhoProva({enviadas:16,validas:0}),16);
});
test('a conta inclui a instrução e não divide proposta nem ultrapassa o saldo do minuto',()=>{
  const itens=loteProva(base).slice(0,8);
  const disponivel=Buffer.byteLength(JSON.stringify(montarPedido(itens)))+4096;
  assert.equal(loteProva({...base,disponivel}).length,8);
  const proposta={itens,t:base.tecnicas[0]};
  assert.deepEqual(loteProva({...base,proposta,disponivel:disponivel-1}),[]);
  assert.deepEqual(loteProva({...base,proposta,disponivel}),itens);
});
