import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {tecnicas}=JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));

test('a aplicação não pergunta o objetivo revelado pelo título',()=>{
  for(const t of tecnicas) for(const p of t.perguntas){
    assert.ok(!p.enunciado.startsWith('Qual é o objetivo de “'+t.nome+'”'), t.id);
    if(p.id!==t.id+'-aplicacao-1') continue;
    assert.equal(new Set(p.alternativas).size,4);
    if(p.explicacoes) continue;
    const passos=t.passos.slice(0,3).map(s=>s.replace(/[.\s]+$/,''));
    assert.equal(p.alternativas[p.correta],passos.join(' → '));
    for(const alt of p.alternativas) assert.deepEqual(alt.split(' → ').sort(),[...passos].sort());
  }
});

test('50/50 e arm drag cobram decisões e explicam cada alternativa',()=>{
  for(const id of ['RA10','RA11']){
    const q=tecnicas.find(t=>t.id===id).perguntas[0];
    assert.doesNotMatch(q.enunciado,/raspagem da|arm drag para/i);
    assert.equal(new Set(q.explicacoes).size,4);
    assert.equal(q.explicacoes[q.correta],q.explicacao);
    assert.doesNotMatch(q.alternativas.join(' '),/50\/50|costas do adversário|lockdown|lapela/i);
  }
});

test('diagnóstico de erro usa ações da mesma ficha e decisões têm explicações por alternativa',()=>{
  for (const t of tecnicas) for (const p of t.perguntas) {
    if (p.enunciado.startsWith('Ao treinar “') && p.tipo==='erro' && !p.id) {
      assert.equal(p.alternativas[p.correta],t.erro_comum);
      assert.ok(p.alternativas.every((a,i)=>i===p.correta||t.passos.includes(a)));
    } else if (p.id!==t.id+'-decisao-1') continue;
    assert.equal(new Set(p.explicacoes).size,4);
    assert.equal(p.explicacao,p.explicacoes[p.correta]);
  }
});
