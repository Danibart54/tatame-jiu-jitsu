import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pesos,lerQualidade,consolidarQualidade} from '../videos/qualidade.mjs';

const trechos=[{tecnica_id:'G01'}];
const item=(n,tecnica_id='G01')=>({tecnica_id,justificativa:'Exemplo',criterios:Object.fromEntries(Object.keys(pesos).map(k=>[k,n]))});

test('notas, faixas e isolamento por técnica',()=>{
  for (const n of [0,69,70,84,85,100]) {
    const r=lerQualidade([item(n),item(100,'G02')],[...trechos,{tecnica_id:'G02'}],[]);
    assert.equal(r.G01.nota,n);
    assert.equal(r.G01.classe,n<70?'alternativa':n<85?'revisao':'excelente');
    assert.equal(r.G02.nota,100);
  }
});

test('sem evidência, justificativa ou critérios inteiros não há nota',()=>{
  for(const dados of [undefined,null,[],[item(10),item(20)],[item(101)],[item(-1)],
    [item(0.1)],[item('50')],[item(80,'G02')],[{...item(90),justificativa:' '}],[{...item(90),criterios:{audio:50}}]]) {
    assert.deepEqual(lerQualidade(dados,trechos,[]),{});
  }
});

test('a média só considera as janelas que demonstram a técnica e têm notas',()=>{
  const notas=n=>({trechos,qualidade:lerQualidade([item(n)],trechos,[])});
  const r=consolidarQualidade([{...notas(40),trechos:[...trechos,...trechos]},notas(100),{trechos},{...notas(60),trechos:[]}]);
  assert.equal(r.G01.nota,70);
  assert.equal(r.G01.classe,'revisao');
});
