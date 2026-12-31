import test from 'node:test';
import assert from 'node:assert/strict';
import {saudeFila} from '../videos/disponibilidade.mjs';

test('painel conta dias parados, recortes publicados e falhas sem expor registros',()=>{
  const agora=Date.now(),lote={pendentes:['x','y'],servicoAte:agora+5000};
  const tecnicas=[{bloco:1,videos:[{youtube_id:'x'}]},{bloco:2,videos:[{recortes:[{}]}]},{bloco:11}];
  const medir=l=>saudeFila(l,lote,{},[{estado:503,em:agora},{estado:429,em:agora}],tecnicas,agora);
  assert.equal(medir([]).dias,null);
  const r=medir([{oficial:true,avaliadoEm:new Date(agora).toISOString()}]);
  assert.deepEqual([r.dias,r.exame,r.faltam,r.comCandidato,r.temporarias,r.limites,r.ate],[14,2,1,1,1,1,agora+5000]);
});

import {esperaServico} from '../videos/cota.mjs';
import {aulaExame} from '../videos/substituicoes.mjs';

test('a espera cresce sem renovar o prazo por consulta e ignora falhas de outro modelo',()=>{
  const hora=3600000, agora=100*hora;
  const h=Array.from({length:5},()=>({em:agora,estado:504,modelo:'a'}));
  for(const [n,horas] of [[1,0],[2,1],[3,2],[4,2],[5,4]]) {
    assert.equal(esperaServico(h.slice(0,n),agora,'a'),horas?agora+horas*hora:0);
  }
  assert.equal(esperaServico(h,agora+hora,'a'),agora+4*hora);
  assert.equal(esperaServico(h,agora+4*hora,'a'),0);
  assert.equal(esperaServico(h,agora,'b'),0);
  assert.equal(esperaServico([...h,{modelo:'a',em:agora,estado:429}],agora,'a'),0);
});

test('pesquisa primeiro a técnica sem candidato, mantendo prioridade das obrigatórias',()=>{
  const tecnicas=['A','B'].map((id,i)=>({id,bloco:i+1,videos:[{youtube_id:id,revisao:true}]}));
  const alvo=()=>aulaExame([],{pendentes:['A']},tecnicas).tecnica_id;
  assert.equal(alvo(),'B');
  tecnicas[0].obrigatoria=true;
  assert.equal(alvo(),'A');
});
