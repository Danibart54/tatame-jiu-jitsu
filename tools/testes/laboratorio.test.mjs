import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cenariosLaboratorio,retornoLaboratorio} from '../../public/js/regras/laboratorio.js';

const {tecnicas} = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
test('laboratório oferece situação e erro para cada ficha sem modificar a base',()=>{
  for(const t of tecnicas) {
    const antes=JSON.stringify(t);
    const lista=cenariosLaboratorio(t);
    // A prova cega pode tirar do app a única pergunta de um desses tipos.
    const esperados=['situacao','erro'].filter(x=>t.perguntas.some(p=>p.tipo===x));
    assert.deepEqual(lista.slice(0,esperados.length).map(q=>q.tipo),esperados,t.id);
    assert.ok(lista.length,t.id);
    assert.equal(new Set(lista).size,lista.length);
    for(const q of lista) {
      if(q.tipo==='continuacao') assert.ok(t.sugestoesJogo.includes(t.continuacao));
      for(const i of [0,1,2,3]) {
        const r=retornoLaboratorio(q,i);
        assert.equal(r.acertou,i===q.correta);
        assert.equal(r.motivo,q.explicacoes[i]);
        assert.equal(r.ajuste,r.acertou?'':q.explicacoes[q.correta]);
        assert.equal(r.resposta,q.alternativas[q.correta]);
      }
    }
    assert.equal(JSON.stringify(t),antes);
  }
});
test('laboratório exclui questões dependentes de vídeo, pendências, lacunas e transições não verificadas',()=>{
  const q=cenariosLaboratorio(tecnicas[0])[0];
  const perguntas=[{...q,revisao_professor:true},{...q,youtube_id:'teste'},{...q,timestamp_seg:0},
    {...q,tipo:'video'},{...q,explicacoes:[]},{...q,correta:5},{...q,tipo:'continuacao'}];
  assert.deepEqual(cenariosLaboratorio({perguntas,continuacao:'M01',sugestoesJogo:[]}),[]);
  assert.deepEqual(cenariosLaboratorio({}),[]);
  assert.throws(()=>retornoLaboratorio(q,-1));
});
