import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditarPedagogia } from './pedagogia.mjs';

const base = {
  enunciado:'O parceiro recupera a postura durante o arrasto. Que ajuste cria um ângulo?',
  alternativas:['Deslocar o quadril para o lado','Segurar a manga sem sair do lugar','Afastar o quadril em linha reta','Soltar o controle antes do giro'],
  correta:0,
  explicacoes:['O deslocamento libera a entrada lateral.', 'A manga não muda o ângulo.', 'Recuar preserva o alinhamento.', 'O outro braço volta a bloquear a entrada.']
};
const conferir = q => auditarPedagogia([{id:'X01',perguntas:[{...base,...q}]}])[0];

test('triagem percebe a pista de posição e o destino repetido mesmo com opções embaralhadas',()=>{
  assert.equal(conferir({}).prioridade,'sem_alertas');
  for (const [enunciado,alternativas] of [
    ['Qual é o objetivo da raspagem da 50/50?', ['Girar na meia guarda','Subir da 50/50','Controlar a manga','Passar a guarda']],
    ['Qual é o objetivo de “Arm drag para as costas”?',['Usar a lapela','Puxar e ir para as costas','Derrubar','Pegar as costas da meia guarda']]
  ]) {
    const q = conferir({enunciado,alternativas,correta:1});
    assert.equal(q.prioridade,'alta');
    assert.match(q.alertas.join(' '),/pista/);
  }
});

test('repetição, opções incompatíveis e explicações insuficientes são sinais distintos',()=>{
  const q = {...base,alternativas:['Firmar a base','firmar a base!','Não fazer nada','Tentar o giro'],explicacoes:null,explicacao:'Firmar a base.'};
  const itens = auditarPedagogia([{id:'X01',perguntas:[q,{...q,id:'Q2'}]}]);
  assert.deepEqual(itens.map(x=>x.pergunta_id),['X01#0','Q2']);
  const alertas = itens[0].alertas.join(' ');
  for (const sinal of [/repetidas/,/mesmo enunciado/,/passiva/,/repetir/,/individualmente/]) assert.match(alertas,sinal);
  assert.equal(conferir({correta:8}).prioridade,'alta');
  assert.equal(conferir({alternativas:[]}).prioridade,'alta');
});

test('sinaliza alternativas provenientes de outras técnicas',()=>{
  const [p] = auditarPedagogia([{id:'X',perguntas:[base]},{id:'Y',objetivo:base.alternativas[1]},{id:'Z',erro_comum:base.alternativas[2]}]);
  assert.equal(p.prioridade,'media');
  assert.match(p.alertas[0],/outras fichas/);
});

test('audita todas as perguntas publicadas uma vez, sem modificar o catálogo',()=>{
  const {tecnicas} = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  const antes = JSON.stringify(tecnicas);
  const itens = auditarPedagogia(tecnicas);
  assert.equal(itens.length,tecnicas.reduce((s,t)=>s+t.perguntas.length,0));
  assert.equal(new Set(itens.map(p=>p.tecnica_id+'/'+p.pergunta_id)).size,itens.length);
  assert.equal(JSON.stringify(tecnicas),antes);
});

test('catálogo mantém explicações completas e distintas e passa na triagem pedagógica',()=>{
  const {tecnicas} = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  for (const t of tecnicas) for (const p of t.perguntas) {
    const ref = t.id + '/' + p.id;
    assert.equal(p.explicacoes.length,4,ref);
    assert.equal(new Set(p.explicacoes.map(e=>e.trim())).size,4,ref);
    assert.ok(p.explicacoes.every(e=>e.trim()),ref);
    assert.equal(p.explicacoes[p.correta],p.explicacao,ref);
    assert.doesNotMatch(JSON.stringify(p),/undefined|passo 0\b/i,ref);
  }
  assert.deepEqual(auditarPedagogia(tecnicas).filter(p=>p.alertas.length),[]);
});
